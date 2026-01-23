//! GOV.UK AI Offline Prototyping Tool - Tauri Backend
//!
//! This module provides the Tauri commands for:
//! - LLM server lifecycle management
//! - Component and page generation
//! - Streaming token output
//! - RAG-based component documentation retrieval
//! - HTML/CSS validation

mod llm;
mod prompt;
mod rag;
mod validator;

use llm::{BackendConfig, BackendType, GenerationRequest, GenerationResponse};
use prompt::{
    build_component_prompt, build_page_prompt, build_refine_prompt, extract_html,
    format_conversation, Message, MessageRole,
};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

/// Backend configuration for frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FrontendBackendConfig {
    #[serde(rename = "type")]
    pub backend_type: String,
    pub base_url: String,
    pub model: String,
}

impl From<FrontendBackendConfig> for BackendConfig {
    fn from(config: FrontendBackendConfig) -> Self {
        let backend_type = match config.backend_type.as_str() {
            "llama-server" => BackendType::LlamaServer,
            "ollama" => BackendType::Ollama,
            "lm-studio" => BackendType::LmStudio,
            _ => BackendType::LlamaServer,
        };

        BackendConfig {
            backend_type,
            base_url: config.base_url,
            model: config.model,
        }
    }
}

/// Start the LLM server with the given configuration
#[tauri::command]
async fn start_llm_server(app: AppHandle, config: FrontendBackendConfig) -> Result<(), String> {
    llm::start_server(&app, config.into())
        .await
        .map_err(|e| e.to_string())
}

/// Stop the LLM server
#[tauri::command]
async fn stop_llm_server() -> Result<(), String> {
    llm::stop_server().await.map_err(|e| e.to_string())
}

/// Check if the LLM server is healthy
#[tauri::command]
async fn check_llm_health() -> Result<bool, String> {
    llm::check_health().await.map_err(|e| e.to_string())
}

/// Update the backend configuration
#[tauri::command]
async fn update_llm_config(config: FrontendBackendConfig) -> Result<(), String> {
    llm::update_config(config.into()).await;
    Ok(())
}

/// Get current backend configuration
#[tauri::command]
async fn get_llm_config() -> Result<FrontendBackendConfig, String> {
    let config = llm::get_config().await;
    Ok(FrontendBackendConfig {
        backend_type: match config.backend_type {
            BackendType::LlamaServer => "llama-server".to_string(),
            BackendType::Ollama => "ollama".to_string(),
            BackendType::LmStudio => "lm-studio".to_string(),
        },
        base_url: config.base_url,
        model: config.model,
    })
}

/// Generate a GOV.UK component
#[tauri::command]
async fn generate_component(
    app: AppHandle,
    request: String,
    component_docs: Option<String>,
    stream: bool,
) -> Result<GenerationResponse, String> {
    // Note: prompt includes component_docs but format_single_turn is used for actual request
    let _prompt = build_component_prompt(&request, component_docs.as_deref());
    let formatted_prompt = prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &request);

    let generation_request = GenerationRequest {
        prompt: formatted_prompt,
        max_tokens: 1024,
        temperature: 0.7,
        stop_sequences: vec!["<end_of_turn>".to_string()],
        stream,
    };

    let result = if stream {
        llm::generate_stream(&app, generation_request).await
    } else {
        llm::generate(generation_request).await
    };

    result
        .map(|mut response| {
            response.content = extract_html(&response.content);
            response
        })
        .map_err(|e| e.to_string())
}

/// Generate a GOV.UK page
#[tauri::command]
async fn generate_page(
    app: AppHandle,
    request: String,
    page_context: Option<String>,
    existing_pages: Option<Vec<String>>,
    stream: bool,
) -> Result<GenerationResponse, String> {
    let prompt = build_page_prompt(
        &request,
        page_context.as_deref(),
        existing_pages.as_deref(),
    );

    let formatted_prompt = prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &prompt);

    let generation_request = GenerationRequest {
        prompt: formatted_prompt,
        max_tokens: 2048,
        temperature: 0.7,
        stop_sequences: vec!["<end_of_turn>".to_string()],
        stream,
    };

    let result = if stream {
        llm::generate_stream(&app, generation_request).await
    } else {
        llm::generate(generation_request).await
    };

    result
        .map(|mut response| {
            response.content = extract_html(&response.content);
            response
        })
        .map_err(|e| e.to_string())
}

/// Refine existing HTML based on user feedback
#[tauri::command]
async fn refine_html(
    app: AppHandle,
    original_html: String,
    refinement_request: String,
    stream: bool,
) -> Result<GenerationResponse, String> {
    let prompt = build_refine_prompt(&original_html, &refinement_request);
    let formatted_prompt = prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &prompt);

    let generation_request = GenerationRequest {
        prompt: formatted_prompt,
        max_tokens: 2048,
        temperature: 0.5, // Lower temperature for refinement
        stop_sequences: vec!["<end_of_turn>".to_string()],
        stream,
    };

    let result = if stream {
        llm::generate_stream(&app, generation_request).await
    } else {
        llm::generate(generation_request).await
    };

    result
        .map(|mut response| {
            response.content = extract_html(&response.content);
            response
        })
        .map_err(|e| e.to_string())
}

/// General chat generation (for conversation mode)
#[tauri::command]
async fn generate_chat(
    app: AppHandle,
    messages: Vec<ChatMessage>,
    stream: bool,
) -> Result<GenerationResponse, String> {
    // Convert frontend messages to internal format
    let internal_messages: Vec<Message> = messages
        .into_iter()
        .map(|m| Message {
            role: match m.role.as_str() {
                "system" => MessageRole::System,
                "assistant" => MessageRole::Assistant,
                _ => MessageRole::User,
            },
            content: m.content,
        })
        .collect();

    let formatted_prompt = format_conversation(&internal_messages);

    let generation_request = GenerationRequest {
        prompt: formatted_prompt,
        max_tokens: 512,
        temperature: 0.7,
        stop_sequences: vec!["<end_of_turn>".to_string()],
        stream,
    };

    let result = if stream {
        llm::generate_stream(&app, generation_request).await
    } else {
        llm::generate(generation_request).await
    };

    result.map_err(|e| e.to_string())
}

/// Chat message from frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

// ============================================================================
// Generation with RAG and Validation
// ============================================================================

/// Generate a component with automatic RAG and validation with retry
#[tauri::command]
async fn generate_component_with_rag(
    app: AppHandle,
    request: String,
    max_components: usize,
    max_retries: usize,
    stream: bool,
) -> Result<GenerationResponseWithValidation, String> {
    // Build prompt with RAG
    let prompt = prompt::build_component_prompt_with_rag(&request, max_components);
    let formatted_prompt = prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &prompt);

    let mut last_response: Option<GenerationResponse> = None;
    let mut last_validation: Option<validator::ValidationResult> = None;
    let mut attempts: u32 = 0;
    let max_retries_u32 = max_retries as u32;

    while attempts <= max_retries_u32 {
        let generation_request = GenerationRequest {
            prompt: if attempts == 0 {
                formatted_prompt.clone()
            } else {
                // Build retry prompt with validation errors
                let errors: Vec<String> = last_validation
                    .as_ref()
                    .map(|v| {
                        v.errors
                            .iter()
                            .map(|e| e.message.clone())
                            .collect()
                    })
                    .unwrap_or_default();

                let retry_prompt = prompt::build_retry_prompt_with_validation(
                    &request,
                    &last_response.as_ref().map(|r| r.content.clone()).unwrap_or_default(),
                    &errors,
                );
                prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &retry_prompt)
            },
            max_tokens: 1024,
            temperature: if attempts == 0 { 0.7 } else { 0.5 }, // Lower temp for retries
            stop_sequences: vec!["<end_of_turn>".to_string()],
            stream,
        };

        let result = if stream {
            llm::generate_stream(&app, generation_request).await
        } else {
            llm::generate(generation_request).await
        };

        match result {
            Ok(mut response) => {
                response.content = prompt::extract_html(&response.content);

                // Validate the generated HTML
                let validation = validator::validate_html(&response.content);

                if validation.is_valid || attempts >= max_retries_u32 {
                    return Ok(GenerationResponseWithValidation {
                        content: response.content,
                        tokens_generated: response.tokens_generated,
                        generation_time_ms: response.generation_time_ms,
                        validation,
                        attempts: attempts + 1,
                    });
                }

                last_response = Some(response);
                last_validation = Some(validation);
                attempts += 1;
            }
            Err(e) => return Err(e.to_string()),
        }
    }

    // Should not reach here, but return last response if it does
    Err("Generation failed after all retries".to_string())
}

/// Response with validation information
#[derive(Debug, Clone, Serialize)]
pub struct GenerationResponseWithValidation {
    pub content: String,
    pub tokens_generated: u32,
    pub generation_time_ms: u64,
    pub validation: validator::ValidationResult,
    pub attempts: u32,
}

/// Generate a page with automatic RAG and validation with retry
#[tauri::command]
async fn generate_page_with_rag(
    app: AppHandle,
    request: String,
    page_context: Option<String>,
    existing_pages: Option<Vec<String>>,
    max_components: usize,
    max_retries: usize,
    stream: bool,
) -> Result<GenerationResponseWithValidation, String> {
    let prompt = prompt::build_page_prompt_with_rag(
        &request,
        page_context.as_deref(),
        existing_pages.as_deref(),
        max_components,
    );
    let formatted_prompt = prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &prompt);

    let mut last_response: Option<GenerationResponse> = None;
    let mut last_validation: Option<validator::ValidationResult> = None;
    let mut attempts: u32 = 0;
    let max_retries_u32 = max_retries as u32;

    while attempts <= max_retries_u32 {
        let generation_request = GenerationRequest {
            prompt: if attempts == 0 {
                formatted_prompt.clone()
            } else {
                let errors: Vec<String> = last_validation
                    .as_ref()
                    .map(|v| v.errors.iter().map(|e| e.message.clone()).collect())
                    .unwrap_or_default();

                let retry_prompt = prompt::build_retry_prompt_with_validation(
                    &request,
                    &last_response.as_ref().map(|r| r.content.clone()).unwrap_or_default(),
                    &errors,
                );
                prompt::format_single_turn(prompt::GOVUK_SYSTEM_PROMPT, &retry_prompt)
            },
            max_tokens: 2048,
            temperature: if attempts == 0 { 0.7 } else { 0.5 },
            stop_sequences: vec!["<end_of_turn>".to_string()],
            stream,
        };

        let result = if stream {
            llm::generate_stream(&app, generation_request).await
        } else {
            llm::generate(generation_request).await
        };

        match result {
            Ok(mut response) => {
                response.content = prompt::extract_html(&response.content);
                let validation = validator::validate_html(&response.content);

                if validation.is_valid || attempts >= max_retries_u32 {
                    return Ok(GenerationResponseWithValidation {
                        content: response.content,
                        tokens_generated: response.tokens_generated,
                        generation_time_ms: response.generation_time_ms,
                        validation,
                        attempts: attempts + 1,
                    });
                }

                last_response = Some(response);
                last_validation = Some(validation);
                attempts += 1;
            }
            Err(e) => return Err(e.to_string()),
        }
    }

    Err("Generation failed after all retries".to_string())
}

// ============================================================================
// RAG Commands
// ============================================================================

/// Load the GOV.UK component database
#[tauri::command]
async fn load_component_database(json_content: String) -> Result<(), String> {
    rag::load_component_database(&json_content)
}

/// Check if the component database is loaded
#[tauri::command]
async fn is_component_database_loaded() -> Result<bool, String> {
    Ok(rag::is_database_loaded())
}

/// Find relevant components for a query
#[tauri::command]
async fn find_relevant_components(query: String, max_results: usize) -> Result<Vec<rag::RetrievalResult>, String> {
    Ok(rag::find_relevant_components(&query, max_results))
}

/// Get component by name
#[tauri::command]
async fn get_component_by_name(name: String) -> Result<Option<rag::ComponentDoc>, String> {
    Ok(rag::get_component_by_name(&name))
}

/// Get all component names
#[tauri::command]
async fn get_all_component_names() -> Result<Vec<String>, String> {
    Ok(rag::get_all_component_names())
}

/// Build query context with relevant component docs
#[tauri::command]
async fn build_query_context(query: String, max_components: usize) -> Result<String, String> {
    Ok(rag::build_query_context(&query, max_components))
}

// ============================================================================
// Validation Commands
// ============================================================================

/// Load the CSS class database
#[tauri::command]
async fn load_css_database(json_content: String) -> Result<(), String> {
    validator::load_css_database(&json_content)
}

/// Check if the CSS database is loaded
#[tauri::command]
async fn is_css_database_loaded() -> Result<bool, String> {
    Ok(validator::is_css_database_loaded())
}

/// Validate HTML for GOV.UK class usage
#[tauri::command]
async fn validate_html(html: String) -> Result<validator::ValidationResult, String> {
    Ok(validator::validate_html(&html))
}

/// Check if a class is valid
#[tauri::command]
async fn is_valid_govuk_class(class: String) -> Result<bool, String> {
    Ok(validator::is_valid_govuk_class(&class))
}

/// Extract all classes from HTML
#[tauri::command]
async fn extract_classes_from_html(html: String) -> Result<Vec<String>, String> {
    Ok(validator::extract_classes(&html))
}

/// Extract only GOV.UK classes from HTML
#[tauri::command]
async fn extract_govuk_classes_from_html(html: String) -> Result<Vec<String>, String> {
    Ok(validator::extract_govuk_classes(&html))
}

/// Legacy greet command (kept for compatibility)
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            // LLM server lifecycle
            start_llm_server,
            stop_llm_server,
            check_llm_health,
            update_llm_config,
            get_llm_config,
            // Generation commands
            generate_component,
            generate_page,
            refine_html,
            generate_chat,
            // Generation with RAG and validation
            generate_component_with_rag,
            generate_page_with_rag,
            // RAG commands
            load_component_database,
            is_component_database_loaded,
            find_relevant_components,
            get_component_by_name,
            get_all_component_names,
            build_query_context,
            // Validation commands
            load_css_database,
            is_css_database_loaded,
            validate_html,
            is_valid_govuk_class,
            extract_classes_from_html,
            extract_govuk_classes_from_html,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
