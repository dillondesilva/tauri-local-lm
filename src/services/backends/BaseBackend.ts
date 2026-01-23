import type { BackendType, LLMBackend, GenerationOptions } from '../../types/llm';

/**
 * Abstract base class for LLM backends
 *
 * Provides common functionality and defines the interface
 * that all backend implementations must follow.
 */
export abstract class BaseBackend implements LLMBackend {
  abstract readonly type: BackendType;
  protected baseUrl: string;
  protected model: string;

  constructor(baseUrl: string, model: string) {
    this.baseUrl = baseUrl;
    this.model = model;
  }

  /**
   * Start the backend service
   * Override in subclasses that need startup logic (e.g., llama-server sidecar)
   */
  async start(): Promise<void> {
    // Default: no-op for external backends
  }

  /**
   * Stop the backend service
   * Override in subclasses that need cleanup logic
   */
  async stop(): Promise<void> {
    // Default: no-op for external backends
  }

  /**
   * Check if the backend is healthy
   * Must be implemented by each backend type
   */
  abstract isHealthy(): Promise<boolean>;

  /**
   * Generate a response for the given prompt
   * Must be implemented by each backend type
   */
  abstract generate(prompt: string, options?: GenerationOptions): Promise<string>;

  /**
   * Generate a streaming response
   * Must be implemented by each backend type
   */
  abstract generateStream(
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void>;

  /**
   * Helper method for making fetch requests with error handling
   */
  protected async fetchWithTimeout(
    url: string,
    options: RequestInit = {},
    timeoutMs: number = 5000
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      return response;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Get the current model name
   */
  getModel(): string {
    return this.model;
  }

  /**
   * Set the model name
   */
  setModel(model: string): void {
    this.model = model;
  }

  /**
   * Get the base URL
   */
  getBaseUrl(): string {
    return this.baseUrl;
  }
}
