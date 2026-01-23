import { BaseBackend } from './BaseBackend';
import type { BackendType, GenerationOptions } from '../../types/llm';

/**
 * LMStudioBackend - External LM Studio instance
 *
 * Connects to a user-managed LM Studio installation.
 * LM Studio exposes an OpenAI-compatible API.
 * Users must have LM Studio running with a model loaded before using this backend.
 *
 * Default endpoint: http://127.0.0.1:1234
 */
export class LMStudioBackend extends BaseBackend {
  readonly type: BackendType = 'lm-studio';

  constructor(
    baseUrl: string = 'http://127.0.0.1:1234',
    model: string = 'local-model'
  ) {
    super(baseUrl, model);
  }

  /**
   * No-op for external backend - user manages LM Studio separately
   */
  async start(): Promise<void> {
    // LM Studio is managed externally by the user
    console.log('LM Studio backend selected - ensure LM Studio is running externally');
  }

  /**
   * No-op for external backend
   */
  async stop(): Promise<void> {
    // Nothing to stop - LM Studio runs externally
  }

  /**
   * Check if LM Studio is running and accessible
   */
  async isHealthy(): Promise<boolean> {
    try {
      const response = await this.fetchWithTimeout(`${this.baseUrl}/v1/models`, {}, 3000);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Generate a response using LM Studio's OpenAI-compatible API
   */
  async generate(prompt: string, options?: GenerationOptions): Promise<string> {
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: options?.maxTokens ?? 512,
        temperature: options?.temperature ?? 0.7,
        stop: options?.stopSequences,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`LM Studio request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * Generate a streaming response using LM Studio's OpenAI-compatible API
   */
  async generateStream(
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: options?.maxTokens ?? 512,
        temperature: options?.temperature ?? 0.7,
        stop: options?.stopSequences,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`LM Studio streaming request failed: ${response.statusText}`);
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
      const lines = chunk.split('\n').filter((line) => line.startsWith('data: '));

      for (const line of lines) {
        const jsonStr = line.slice(6); // Remove 'data: ' prefix
        if (jsonStr === '[DONE]') continue;

        try {
          const data = JSON.parse(jsonStr);
          const content = data.choices?.[0]?.delta?.content;
          if (content) {
            onToken(content);
          }
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }

  /**
   * Generate with full conversation history (OpenAI chat format)
   */
  async generateWithHistory(
    messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
    options?: GenerationOptions
  ): Promise<string> {
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        max_tokens: options?.maxTokens ?? 512,
        temperature: options?.temperature ?? 0.7,
        stop: options?.stopSequences,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`LM Studio request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * List available models from LM Studio
   */
  async listModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/v1/models`);
      if (!response.ok) {
        return [];
      }
      const data = await response.json();
      return data.data?.map((m: { id: string }) => m.id) || [];
    } catch {
      return [];
    }
  }
}
