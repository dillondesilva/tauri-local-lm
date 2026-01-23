/**
 * LLM Backend Type Definitions
 *
 * Supports three backend types:
 * - llama-server: Bundled sidecar (default)
 * - ollama: External Ollama instance
 * - lm-studio: External LM Studio instance
 */

export type BackendType = 'llama-server' | 'ollama' | 'lm-studio';

export interface BackendConfig {
  type: BackendType;
  baseUrl: string;
  model: string;
}

export interface LlamaServerConfig {
  model: string; // HuggingFace model ID, e.g., 'second-state/StarCoder2-3B-GGUF'
}

export interface ExternalBackendConfig {
  baseUrl: string;
  model: string;
}

export interface Settings {
  activeBackend: BackendType;
  backends: {
    'llama-server': LlamaServerConfig;
    'ollama': ExternalBackendConfig;
    'lm-studio': ExternalBackendConfig;
  };
}

export const DEFAULT_SETTINGS: Settings = {
  activeBackend: 'llama-server',
  backends: {
    'llama-server': {
      model: 'second-state/StarCoder2-3B-GGUF',
    },
    'ollama': {
      baseUrl: 'http://127.0.0.1:11434',
      model: 'starcoder2:3b',
    },
    'lm-studio': {
      baseUrl: 'http://127.0.0.1:1234',
      model: 'local-model',
    },
  },
};

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerationOptions {
  maxTokens?: number;
  temperature?: number;
  stopSequences?: string[];
}

/**
 * Abstract interface for LLM backends
 */
export interface LLMBackend {
  readonly type: BackendType;

  /**
   * Start the backend (only applies to llama-server sidecar)
   */
  start(): Promise<void>;

  /**
   * Stop the backend (only applies to llama-server sidecar)
   */
  stop(): Promise<void>;

  /**
   * Check if the backend is healthy and ready to accept requests
   */
  isHealthy(): Promise<boolean>;

  /**
   * Generate a response for the given prompt
   */
  generate(prompt: string, options?: GenerationOptions): Promise<string>;

  /**
   * Generate a streaming response
   */
  generateStream(
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void>;
}

/**
 * Backend status information
 */
export interface BackendStatus {
  type: BackendType;
  isConnected: boolean;
  isStarting: boolean;
  error?: string;
}
