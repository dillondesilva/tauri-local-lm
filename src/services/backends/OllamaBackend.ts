import { BaseBackend } from './BaseBackend';
import type { BackendType, GenerationOptions } from '../../types/llm';

/**
 * OllamaBackend - External Ollama instance
 *
 * Connects to a user-managed Ollama installation.
 * Users must have Ollama running separately before using this backend.
 *
 * Default endpoint: http://127.0.0.1:11434
 */
export class OllamaBackend extends BaseBackend {
  readonly type: BackendType = 'ollama';

  constructor(
    baseUrl: string = 'http://127.0.0.1:11434',
    model: string = 'starcoder2:3b'
  ) {
    super(baseUrl, model);
  }

  /**
   * No-op for external backend - user manages Ollama separately
   */
  async start(): Promise<void> {
    // Ollama is managed externally by the user
    console.log('Ollama backend selected - ensure Ollama is running externally');
  }

  /**
   * No-op for external backend
   */
  async stop(): Promise<void> {
    // Nothing to stop - Ollama runs externally
  }

  /**
   * Check if Ollama is running and accessible
   */
  async isHealthy(): Promise<boolean> {
    try {
      const response = await this.fetchWithTimeout(`${this.baseUrl}/api/tags`, {}, 3000);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Generate a response using Ollama's API
   */
  async generate(prompt: string, options?: GenerationOptions): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        prompt: prompt,
        stream: false,
        options: {
          num_predict: options?.maxTokens ?? 512,
          temperature: options?.temperature ?? 0.7,
          stop: options?.stopSequences,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.response || '';
  }

  /**
   * Generate a streaming response using Ollama's API
   */
  async generateStream(
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        prompt: prompt,
        stream: true,
        options: {
          num_predict: options?.maxTokens ?? 512,
          temperature: options?.temperature ?? 0.7,
          stop: options?.stopSequences,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama streaming request failed: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body for streaming');
    }

    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter((line) => line.trim());

      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          if (data.response) {
            onToken(data.response);
          }
          if (data.done) {
            return;
          }
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }

  /**
   * List available models from Ollama
   */
  async listModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      if (!response.ok) {
        return [];
      }
      const data = await response.json();
      return data.models?.map((m: { name: string }) => m.name) || [];
    } catch {
      return [];
    }
  }

  /**
   * Check if a specific model is available
   */
  async hasModel(modelName: string): Promise<boolean> {
    const models = await this.listModels();
    return models.includes(modelName);
  }
}
