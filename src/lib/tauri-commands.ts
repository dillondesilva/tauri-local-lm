/**
 * Tauri Command Bindings
 *
 * TypeScript bindings for Rust IPC commands.
 * These functions call the Rust backend via Tauri's invoke API.
 */

import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';

// ============================================================================
// Types
// ============================================================================

export interface BackendConfig {
  type: 'llama-server' | 'ollama' | 'lm-studio';
  base_url: string;
  model: string;
}

export interface GenerationResponse {
  content: string;
  tokens_generated: number;
  generation_time_ms: number;
}

export interface StreamingToken {
  token: string;
  done: boolean;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// ============================================================================
// RAG Types
// ============================================================================

export interface ComponentDoc {
  name: string;
  description: string;
  keywords: string[];
  css_classes: string[];
  html_example: string;
  accessibility_notes?: string;
}

export interface RetrievalResult {
  component: ComponentDoc;
  relevance_score: number;
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationError {
  error_type: string;
  message: string;
  class_name?: string;
  suggestion?: string;
}

export interface ValidationWarning {
  warning_type: string;
  message: string;
  class_name?: string;
}

export interface ValidationStats {
  total_classes: number;
  govuk_classes: number;
  valid_govuk_classes: number;
  invalid_govuk_classes: number;
  non_govuk_classes: number;
}

export interface ValidationResult {
  is_valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: ValidationStats;
}

export interface GenerationResponseWithValidation {
  content: string;
  tokens_generated: number;
  generation_time_ms: number;
  validation: ValidationResult;
  attempts: number;
}

// ============================================================================
// LLM Server Lifecycle
// ============================================================================

/**
 * Start the LLM server with the given configuration
 */
export async function startLlmServer(config: BackendConfig): Promise<void> {
  await invoke('start_llm_server', { config });
}

/**
 * Stop the LLM server
 */
export async function stopLlmServer(): Promise<void> {
  await invoke('stop_llm_server');
}

/**
 * Check if the LLM server is healthy
 */
export async function checkLlmHealth(): Promise<boolean> {
  return await invoke<boolean>('check_llm_health');
}

/**
 * Update the backend configuration
 */
export async function updateLlmConfig(config: BackendConfig): Promise<void> {
  await invoke('update_llm_config', { config });
}

/**
 * Get current backend configuration
 */
export async function getLlmConfig(): Promise<BackendConfig> {
  return await invoke<BackendConfig>('get_llm_config');
}

// ============================================================================
// Generation Commands
// ============================================================================

/**
 * Generate a GOV.UK component
 */
export async function generateComponent(
  request: string,
  componentDocs?: string,
  stream: boolean = false
): Promise<GenerationResponse> {
  return await invoke<GenerationResponse>('generate_component', {
    request,
    componentDocs: componentDocs ?? null,
    stream,
  });
}

/**
 * Generate a GOV.UK page
 */
export async function generatePage(
  request: string,
  pageContext?: string,
  existingPages?: string[],
  stream: boolean = false
): Promise<GenerationResponse> {
  return await invoke<GenerationResponse>('generate_page', {
    request,
    pageContext: pageContext ?? null,
    existingPages: existingPages ?? null,
    stream,
  });
}

/**
 * Refine existing HTML based on user feedback
 */
export async function refineHtml(
  originalHtml: string,
  refinementRequest: string,
  stream: boolean = false
): Promise<GenerationResponse> {
  return await invoke<GenerationResponse>('refine_html', {
    originalHtml,
    refinementRequest,
    stream,
  });
}

/**
 * General chat generation
 */
export async function generateChat(
  messages: ChatMessage[],
  stream: boolean = false
): Promise<GenerationResponse> {
  return await invoke<GenerationResponse>('generate_chat', {
    messages,
    stream,
  });
}

// ============================================================================
// Generation with RAG and Validation
// ============================================================================

/**
 * Generate a component with automatic RAG and validation
 */
export async function generateComponentWithRag(
  request: string,
  maxComponents: number = 3,
  maxRetries: number = 2,
  stream: boolean = false
): Promise<GenerationResponseWithValidation> {
  return await invoke<GenerationResponseWithValidation>('generate_component_with_rag', {
    request,
    maxComponents,
    maxRetries,
    stream,
  });
}

/**
 * Generate a page with automatic RAG and validation
 */
export async function generatePageWithRag(
  request: string,
  pageContext?: string,
  existingPages?: string[],
  maxComponents: number = 5,
  maxRetries: number = 2,
  stream: boolean = false
): Promise<GenerationResponseWithValidation> {
  return await invoke<GenerationResponseWithValidation>('generate_page_with_rag', {
    request,
    pageContext: pageContext ?? null,
    existingPages: existingPages ?? null,
    maxComponents,
    maxRetries,
    stream,
  });
}

// ============================================================================
// RAG Commands
// ============================================================================

/**
 * Load the GOV.UK component database
 */
export async function loadComponentDatabase(jsonContent: string): Promise<void> {
  await invoke('load_component_database', { jsonContent });
}

/**
 * Check if the component database is loaded
 */
export async function isComponentDatabaseLoaded(): Promise<boolean> {
  return await invoke<boolean>('is_component_database_loaded');
}

/**
 * Find relevant components for a query
 */
export async function findRelevantComponents(
  query: string,
  maxResults: number = 5
): Promise<RetrievalResult[]> {
  return await invoke<RetrievalResult[]>('find_relevant_components', {
    query,
    maxResults,
  });
}

/**
 * Get a component by name
 */
export async function getComponentByName(name: string): Promise<ComponentDoc | null> {
  return await invoke<ComponentDoc | null>('get_component_by_name', { name });
}

/**
 * Get all component names
 */
export async function getAllComponentNames(): Promise<string[]> {
  return await invoke<string[]>('get_all_component_names');
}

/**
 * Build query context with relevant component docs
 */
export async function buildQueryContext(
  query: string,
  maxComponents: number = 3
): Promise<string> {
  return await invoke<string>('build_query_context', { query, maxComponents });
}

// ============================================================================
// Validation Commands
// ============================================================================

/**
 * Load the CSS class database
 */
export async function loadCssDatabase(jsonContent: string): Promise<void> {
  await invoke('load_css_database', { jsonContent });
}

/**
 * Check if the CSS database is loaded
 */
export async function isCssDatabaseLoaded(): Promise<boolean> {
  return await invoke<boolean>('is_css_database_loaded');
}

/**
 * Validate HTML for GOV.UK class usage
 */
export async function validateHtml(html: string): Promise<ValidationResult> {
  return await invoke<ValidationResult>('validate_html', { html });
}

/**
 * Check if a class is a valid GOV.UK class
 */
export async function isValidGovukClass(className: string): Promise<boolean> {
  return await invoke<boolean>('is_valid_govuk_class', { class: className });
}

/**
 * Extract all classes from HTML
 */
export async function extractClassesFromHtml(html: string): Promise<string[]> {
  return await invoke<string[]>('extract_classes_from_html', { html });
}

/**
 * Extract only GOV.UK classes from HTML
 */
export async function extractGovukClassesFromHtml(html: string): Promise<string[]> {
  return await invoke<string[]>('extract_govuk_classes_from_html', { html });
}

// ============================================================================
// Event Listeners
// ============================================================================

/**
 * Listen for streaming tokens
 */
export async function onStreamingToken(
  callback: (token: StreamingToken) => void
): Promise<UnlistenFn> {
  return await listen<StreamingToken>('llm-stream-token', (event) => {
    callback(event.payload);
  });
}

/**
 * Listen for LLM errors
 */
export async function onLlmError(
  callback: (error: string) => void
): Promise<UnlistenFn> {
  return await listen<string>('llm-error', (event) => {
    callback(event.payload);
  });
}

/**
 * Listen for LLM server termination
 */
export async function onLlmTerminated(
  callback: (payload: unknown) => void
): Promise<UnlistenFn> {
  return await listen('llm-terminated', (event) => {
    callback(event.payload);
  });
}

// ============================================================================
// Streaming Generation Helper
// ============================================================================

/**
 * Generate with streaming support
 *
 * This helper sets up the event listener before starting generation,
 * collects tokens, and returns the full response when complete.
 */
export async function generateWithStreaming(
  type: 'component' | 'page' | 'chat' | 'refine',
  params: {
    request?: string;
    componentDocs?: string;
    pageContext?: string;
    existingPages?: string[];
    originalHtml?: string;
    refinementRequest?: string;
    messages?: ChatMessage[];
  },
  onToken: (token: string) => void
): Promise<GenerationResponse> {
  // Set up the streaming listener
  let fullContent = '';
  const unlisten = await onStreamingToken((streamToken) => {
    if (streamToken.token) {
      fullContent += streamToken.token;
      onToken(streamToken.token);
    }
  });

  try {
    let response: GenerationResponse;

    switch (type) {
      case 'component':
        response = await generateComponent(
          params.request!,
          params.componentDocs,
          true
        );
        break;

      case 'page':
        response = await generatePage(
          params.request!,
          params.pageContext,
          params.existingPages,
          true
        );
        break;

      case 'chat':
        response = await generateChat(params.messages!, true);
        break;

      case 'refine':
        response = await refineHtml(
          params.originalHtml!,
          params.refinementRequest!,
          true
        );
        break;

      default:
        throw new Error(`Unknown generation type: ${type}`);
    }

    // Use the streamed content if available, otherwise use response content
    return {
      ...response,
      content: fullContent || response.content,
    };
  } finally {
    unlisten();
  }
}
