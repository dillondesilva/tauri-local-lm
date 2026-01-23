//! LLM Module - Manages llama-server sidecar lifecycle and communication
//!
//! This module handles:
//! - Starting and stopping the llama-server sidecar process
//! - Health checks
//! - HTTP communication with the server
//! - Streaming tokens via Tauri events

use futures::StreamExt;
use once_cell::sync::Lazy;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;
use thiserror::Error;
use tokio::sync::RwLock;

/// Global LLM state
static LLM_STATE: Lazy<Arc<RwLock<LlmState>>> = Lazy::new(|| Arc::new(RwLock::new(LlmState::default())));

/// HTTP client for communicating with llama-server
static HTTP_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .timeout(std::time::Duration::from_secs(300)) // 5 min timeout for generation
        .build()
        .expect("Failed to create HTTP client")
});

/// LLM backend types
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum BackendType {
    LlamaServer,
    Ollama,
    LmStudio,
}

impl Default for BackendType {
    fn default() -> Self {
        Self::LlamaServer
    }
}

/// Backend configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackendConfig {
    pub backend_type: BackendType,
    pub base_url: String,
    pub model: String,
}

impl Default for BackendConfig {
    fn default() -> Self {
        Self {
            backend_type: BackendType::LlamaServer,
            base_url: "http://127.0.0.1:8080".to_string(),
            model: "second-state/StarCoder2-3B-GGUF".to_string(),
        }
    }
}

/// LLM state tracking
#[derive(Default)]
struct LlmState {
    child_process: Option<CommandChild>,
    config: BackendConfig,
    is_starting: bool,
}

/// Errors that can occur in LLM operations
#[derive(Error, Debug)]
#[allow(dead_code)]
pub enum LlmError {
    #[error("Failed to start LLM server: {0}")]
    StartError(String),
    #[error("LLM server not running")]
    NotRunning,
    #[error("HTTP request failed: {0}")]
    HttpError(#[from] reqwest::Error),
    #[error("Server returned error: {0}")]
    ServerError(String),
    #[error("JSON parse error: {0}")]
    JsonError(#[from] serde_json::Error),
    #[error("Generation cancelled")]
    Cancelled,
}

impl Serialize for LlmError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

/// Generation request parameters
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenerationRequest {
    pub prompt: String,
    #[serde(default = "default_max_tokens")]
    pub max_tokens: u32,
    #[serde(default = "default_temperature")]
    pub temperature: f32,
    #[serde(default)]
    pub stop_sequences: Vec<String>,
    #[serde(default)]
    pub stream: bool,
}

fn default_max_tokens() -> u32 {
    512
}

fn default_temperature() -> f32 {
    0.7
}

/// Generation response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenerationResponse {
    pub content: String,
    pub tokens_generated: u32,
    pub generation_time_ms: u64,
}

/// Streaming token event payload
#[derive(Debug, Clone, Serialize)]
pub struct StreamingToken {
    pub token: String,
    pub done: bool,
}

/// llama-server completion request
#[derive(Debug, Serialize)]
struct LlamaCompletionRequest {
    prompt: String,
    n_predict: u32,
    temperature: f32,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    stop: Vec<String>,
    stream: bool,
}

/// llama-server completion response
#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct LlamaCompletionResponse {
    content: String,
    #[serde(default)]
    tokens_predicted: u32,
    #[serde(default)]
    generation_time_ms: u64,
}

/// Streaming chunk from llama-server
#[derive(Debug, Deserialize)]
struct LlamaStreamChunk {
    content: String,
    #[serde(default)]
    stop: bool,
}

/// Start the llama-server sidecar
pub async fn start_server(app: &AppHandle, config: BackendConfig) -> Result<(), LlmError> {
    let mut state = LLM_STATE.write().await;

    // Check if already running
    if state.child_process.is_some() {
        return Ok(());
    }

    // Only start sidecar for llama-server backend
    if config.backend_type != BackendType::LlamaServer {
        state.config = config;
        return Ok(());
    }

    state.is_starting = true;
    state.config = config.clone();

    let shell = app.shell();
    let sidecar = shell
        .sidecar("runtime/llama-cpp/bin/llama-server")
        .map_err(|e| LlmError::StartError(e.to_string()))?
        .args(["-hf", &config.model]);

    let (mut rx, child) = sidecar
        .spawn()
        .map_err(|e| LlmError::StartError(e.to_string()))?;

    log::info!("LLM server started with PID: {:?}", child.pid());

    // Store the child process
    state.child_process = Some(child);
    state.is_starting = false;

    // Spawn a task to handle stdout/stderr
    let app_handle = app.clone();
    tokio::spawn(async move {
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    log::debug!("llama-server stdout: {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Stderr(line) => {
                    log::debug!("llama-server stderr: {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Error(error) => {
                    log::error!("llama-server error: {}", error);
                    let _ = app_handle.emit("llm-error", error);
                }
                CommandEvent::Terminated(payload) => {
                    log::info!("llama-server terminated: {:?}", payload);
                    let _ = app_handle.emit("llm-terminated", payload);

                    // Clear the child process reference
                    if let Ok(mut state) = LLM_STATE.try_write() {
                        state.child_process = None;
                    }
                }
                _ => {}
            }
        }
    });

    Ok(())
}

/// Stop the llama-server sidecar
pub async fn stop_server() -> Result<(), LlmError> {
    let mut state = LLM_STATE.write().await;

    if let Some(child) = state.child_process.take() {
        child.kill().map_err(|e| LlmError::StartError(e.to_string()))?;
        log::info!("LLM server stopped");
    }

    Ok(())
}

/// Check if the server is healthy
pub async fn check_health() -> Result<bool, LlmError> {
    let state = LLM_STATE.read().await;
    let base_url = &state.config.base_url;

    let health_url = match state.config.backend_type {
        BackendType::LlamaServer => format!("{}/health", base_url),
        BackendType::Ollama => format!("{}/api/tags", base_url),
        BackendType::LmStudio => format!("{}/v1/models", base_url),
    };

    match HTTP_CLIENT
        .get(&health_url)
        .timeout(std::time::Duration::from_secs(3))
        .send()
        .await
    {
        Ok(response) => Ok(response.status().is_success()),
        Err(_) => Ok(false),
    }
}

/// Generate a completion (non-streaming)
pub async fn generate(request: GenerationRequest) -> Result<GenerationResponse, LlmError> {
    let state = LLM_STATE.read().await;
    let config = &state.config;

    let start_time = std::time::Instant::now();

    let response = match config.backend_type {
        BackendType::LlamaServer => generate_llama_server(config, &request).await?,
        BackendType::Ollama => generate_ollama(config, &request).await?,
        BackendType::LmStudio => generate_lm_studio(config, &request).await?,
    };

    Ok(GenerationResponse {
        content: response.content,
        tokens_generated: response.tokens_predicted,
        generation_time_ms: start_time.elapsed().as_millis() as u64,
    })
}

/// Generate with streaming (emits tokens via Tauri events)
pub async fn generate_stream(
    app: &AppHandle,
    request: GenerationRequest,
) -> Result<GenerationResponse, LlmError> {
    let state = LLM_STATE.read().await;
    let config = state.config.clone();
    drop(state); // Release the lock before streaming

    let start_time = std::time::Instant::now();

    let content = match config.backend_type {
        BackendType::LlamaServer => stream_llama_server(app, &config, &request).await?,
        BackendType::Ollama => stream_ollama(app, &config, &request).await?,
        BackendType::LmStudio => stream_lm_studio(app, &config, &request).await?,
    };

    // Emit completion event
    let _ = app.emit("llm-stream-token", StreamingToken {
        token: String::new(),
        done: true,
    });

    Ok(GenerationResponse {
        content,
        tokens_generated: 0, // Not easily tracked in streaming mode
        generation_time_ms: start_time.elapsed().as_millis() as u64,
    })
}

/// Update backend configuration
pub async fn update_config(config: BackendConfig) {
    let mut state = LLM_STATE.write().await;
    state.config = config;
}

/// Get current configuration
pub async fn get_config() -> BackendConfig {
    let state = LLM_STATE.read().await;
    state.config.clone()
}

// ============================================================================
// Backend-specific implementations
// ============================================================================

async fn generate_llama_server(
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<LlamaCompletionResponse, LlmError> {
    let llama_request = LlamaCompletionRequest {
        prompt: request.prompt.clone(),
        n_predict: request.max_tokens,
        temperature: request.temperature,
        stop: request.stop_sequences.clone(),
        stream: false,
    };

    let response = HTTP_CLIENT
        .post(format!("{}/completions", config.base_url))
        .json(&llama_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let completion: LlamaCompletionResponse = response.json().await?;
    Ok(completion)
}

async fn stream_llama_server(
    app: &AppHandle,
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<String, LlmError> {
    let llama_request = LlamaCompletionRequest {
        prompt: request.prompt.clone(),
        n_predict: request.max_tokens,
        temperature: request.temperature,
        stop: request.stop_sequences.clone(),
        stream: true,
    };

    let response = HTTP_CLIENT
        .post(format!("{}/completions", config.base_url))
        .json(&llama_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let mut full_content = String::new();
    let mut stream = response.bytes_stream();

    while let Some(chunk_result) = stream.next().await {
        let chunk = chunk_result?;
        let text = String::from_utf8_lossy(&chunk);

        // Parse SSE data lines
        for line in text.lines() {
            if let Some(data) = line.strip_prefix("data: ") {
                if data == "[DONE]" {
                    continue;
                }

                if let Ok(chunk) = serde_json::from_str::<LlamaStreamChunk>(data) {
                    full_content.push_str(&chunk.content);

                    // Emit token event
                    let _ = app.emit("llm-stream-token", StreamingToken {
                        token: chunk.content,
                        done: chunk.stop,
                    });
                }
            }
        }
    }

    Ok(full_content)
}

async fn generate_ollama(
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<LlamaCompletionResponse, LlmError> {
    #[derive(Serialize)]
    struct OllamaRequest {
        model: String,
        prompt: String,
        stream: bool,
        options: OllamaOptions,
    }

    #[derive(Serialize)]
    struct OllamaOptions {
        num_predict: u32,
        temperature: f32,
    }

    #[derive(Deserialize)]
    struct OllamaResponse {
        response: String,
    }

    let ollama_request = OllamaRequest {
        model: config.model.clone(),
        prompt: request.prompt.clone(),
        stream: false,
        options: OllamaOptions {
            num_predict: request.max_tokens,
            temperature: request.temperature,
        },
    };

    let response = HTTP_CLIENT
        .post(format!("{}/api/generate", config.base_url))
        .json(&ollama_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let ollama_response: OllamaResponse = response.json().await?;
    Ok(LlamaCompletionResponse {
        content: ollama_response.response,
        tokens_predicted: 0,
        generation_time_ms: 0,
    })
}

async fn stream_ollama(
    app: &AppHandle,
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<String, LlmError> {
    #[derive(Serialize)]
    struct OllamaRequest {
        model: String,
        prompt: String,
        stream: bool,
        options: OllamaOptions,
    }

    #[derive(Serialize)]
    struct OllamaOptions {
        num_predict: u32,
        temperature: f32,
    }

    #[derive(Deserialize)]
    struct OllamaStreamChunk {
        response: String,
        done: bool,
    }

    let ollama_request = OllamaRequest {
        model: config.model.clone(),
        prompt: request.prompt.clone(),
        stream: true,
        options: OllamaOptions {
            num_predict: request.max_tokens,
            temperature: request.temperature,
        },
    };

    let response = HTTP_CLIENT
        .post(format!("{}/api/generate", config.base_url))
        .json(&ollama_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let mut full_content = String::new();
    let mut stream = response.bytes_stream();

    while let Some(chunk_result) = stream.next().await {
        let chunk = chunk_result?;
        let text = String::from_utf8_lossy(&chunk);

        for line in text.lines().filter(|l| !l.is_empty()) {
            if let Ok(chunk) = serde_json::from_str::<OllamaStreamChunk>(line) {
                full_content.push_str(&chunk.response);

                let _ = app.emit("llm-stream-token", StreamingToken {
                    token: chunk.response,
                    done: chunk.done,
                });
            }
        }
    }

    Ok(full_content)
}

async fn generate_lm_studio(
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<LlamaCompletionResponse, LlmError> {
    #[derive(Serialize)]
    struct OpenAIRequest {
        model: String,
        messages: Vec<OpenAIMessage>,
        max_tokens: u32,
        temperature: f32,
        stream: bool,
    }

    #[derive(Serialize)]
    struct OpenAIMessage {
        role: String,
        content: String,
    }

    #[derive(Deserialize)]
    struct OpenAIResponse {
        choices: Vec<OpenAIChoice>,
    }

    #[derive(Deserialize)]
    struct OpenAIChoice {
        message: OpenAIResponseMessage,
    }

    #[derive(Deserialize)]
    struct OpenAIResponseMessage {
        content: String,
    }

    let openai_request = OpenAIRequest {
        model: config.model.clone(),
        messages: vec![OpenAIMessage {
            role: "user".to_string(),
            content: request.prompt.clone(),
        }],
        max_tokens: request.max_tokens,
        temperature: request.temperature,
        stream: false,
    };

    let response = HTTP_CLIENT
        .post(format!("{}/v1/chat/completions", config.base_url))
        .json(&openai_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let openai_response: OpenAIResponse = response.json().await?;
    let content = openai_response
        .choices
        .first()
        .map(|c| c.message.content.clone())
        .unwrap_or_default();

    Ok(LlamaCompletionResponse {
        content,
        tokens_predicted: 0,
        generation_time_ms: 0,
    })
}

async fn stream_lm_studio(
    app: &AppHandle,
    config: &BackendConfig,
    request: &GenerationRequest,
) -> Result<String, LlmError> {
    #[derive(Serialize)]
    struct OpenAIRequest {
        model: String,
        messages: Vec<OpenAIMessage>,
        max_tokens: u32,
        temperature: f32,
        stream: bool,
    }

    #[derive(Serialize)]
    struct OpenAIMessage {
        role: String,
        content: String,
    }

    #[derive(Deserialize)]
    struct OpenAIStreamChunk {
        choices: Vec<OpenAIStreamChoice>,
    }

    #[derive(Deserialize)]
    struct OpenAIStreamChoice {
        delta: OpenAIDelta,
        finish_reason: Option<String>,
    }

    #[derive(Deserialize)]
    struct OpenAIDelta {
        content: Option<String>,
    }

    let openai_request = OpenAIRequest {
        model: config.model.clone(),
        messages: vec![OpenAIMessage {
            role: "user".to_string(),
            content: request.prompt.clone(),
        }],
        max_tokens: request.max_tokens,
        temperature: request.temperature,
        stream: true,
    };

    let response = HTTP_CLIENT
        .post(format!("{}/v1/chat/completions", config.base_url))
        .json(&openai_request)
        .send()
        .await?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(LlmError::ServerError(error_text));
    }

    let mut full_content = String::new();
    let mut stream = response.bytes_stream();

    while let Some(chunk_result) = stream.next().await {
        let chunk = chunk_result?;
        let text = String::from_utf8_lossy(&chunk);

        for line in text.lines() {
            if let Some(data) = line.strip_prefix("data: ") {
                if data == "[DONE]" {
                    continue;
                }

                if let Ok(chunk) = serde_json::from_str::<OpenAIStreamChunk>(data) {
                    if let Some(choice) = chunk.choices.first() {
                        if let Some(content) = &choice.delta.content {
                            full_content.push_str(content);

                            let _ = app.emit("llm-stream-token", StreamingToken {
                                token: content.clone(),
                                done: choice.finish_reason.is_some(),
                            });
                        }
                    }
                }
            }
        }
    }

    Ok(full_content)
}
