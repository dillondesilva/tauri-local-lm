import { Command, Child } from '@tauri-apps/plugin-shell';
import { BaseBackend } from './BaseBackend';
import type { BackendType, GenerationOptions } from '../../types/llm';

/**
 * LlamaServerBackend - Bundled llama.cpp server sidecar
 *
 * This backend spawns the bundled llama-server binary as a sidecar process.
 * It's the default backend that works out of the box without external dependencies.
 */
export class LlamaServerBackend extends BaseBackend {
  readonly type: BackendType = 'llama-server';
  private childProcess: Child | null = null;
  private isStarting: boolean = false;

  constructor(model: string = 'second-state/StarCoder2-3B-GGUF') {
    super('http://127.0.0.1:8080', model);
  }

  /**
   * Start the llama-server sidecar process
   */
  async start(): Promise<void> {
    if (this.childProcess || this.isStarting) {
      console.log('LlamaServer already running or starting');
      return;
    }

    this.isStarting = true;

    try {
      const command = Command.sidecar('runtime/llama-cpp/bin/llama-server', [
        '-hf',
        this.model,
      ]);

      command.on('close', (data) => {
        console.log(`LlamaServer finished with code ${data.code} and signal ${data.signal}`);
        this.childProcess = null;
      });

      command.on('error', (error) => {
        console.error(`LlamaServer error: "${error}"`);
      });

      command.stdout.on('data', (line) => {
        console.log(`LlamaServer stdout: "${line}"`);
      });

      command.stderr.on('data', (line) => {
        console.log(`LlamaServer stderr: "${line}"`);
      });

      this.childProcess = await command.spawn();
      console.log('LlamaServer started with PID:', this.childProcess.pid);
    } catch (error) {
      console.error('Failed to start LlamaServer:', error);
      throw error;
    } finally {
      this.isStarting = false;
    }
  }

  /**
   * Stop the llama-server sidecar process
   */
  async stop(): Promise<void> {
    if (this.childProcess) {
      try {
        await this.childProcess.kill();
        console.log('LlamaServer stopped');
      } catch (error) {
        console.error('Failed to stop LlamaServer:', error);
      } finally {
        this.childProcess = null;
      }
    }
  }

  /**
   * Check if the server is healthy and ready
   */
  async isHealthy(): Promise<boolean> {
    try {
      const response = await this.fetchWithTimeout(`${this.baseUrl}/health`, {}, 3000);
      return response.status === 200;
    } catch {
      return false;
    }
  }

  /**
   * Generate a response using llama-server's completions endpoint
   */
  async generate(prompt: string, options?: GenerationOptions): Promise<string> {
    const response = await fetch(`${this.baseUrl}/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: this.formatPrompt(prompt),
        n_predict: options?.maxTokens ?? 512,
        temperature: options?.temperature ?? 0.7,
        stop: options?.stopSequences ?? ['<end_of_turn>'],
      }),
    });

    if (!response.ok) {
      throw new Error(`LlamaServer request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.content || String(data);
  }

  /**
   * Generate a streaming response
   * Note: llama-server supports streaming via SSE
   */
  async generateStream(
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: this.formatPrompt(prompt),
        n_predict: options?.maxTokens ?? 512,
        temperature: options?.temperature ?? 0.7,
        stop: options?.stopSequences ?? ['<end_of_turn>'],
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`LlamaServer streaming request failed: ${response.statusText}`);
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
          if (data.content) {
            onToken(data.content);
          }
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }

  /**
   * Format prompt using Gemma chat template
   * This matches the format used by the original App.tsx
   */
  private formatPrompt(prompt: string): string {
    return `<bos><start_of_turn>user\n${prompt}<end_of_turn>\n<start_of_turn>model\n`;
  }

  /**
   * Format a full conversation history
   */
  formatConversation(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  ): string {
    const history = messages
      .map((msg) => `<start_of_turn>${msg.role}\n${msg.content}<end_of_turn>\n`)
      .join('');
    return `<bos>${history}<start_of_turn>model\n`;
  }

  /**
   * Check if the sidecar process is running
   */
  isRunning(): boolean {
    return this.childProcess !== null;
  }
}
