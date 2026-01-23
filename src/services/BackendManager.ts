import type { BackendType, LLMBackend, Settings } from '../types/llm';
import { LlamaServerBackend, OllamaBackend, LMStudioBackend } from './backends';

/**
 * BackendManager - Factory and lifecycle manager for LLM backends
 *
 * Handles creation, switching, and lifecycle management of backends.
 * Ensures only one backend is active at a time.
 */
export class BackendManager {
  private currentBackend: LLMBackend | null = null;
  private settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  /**
   * Create a backend instance based on type and settings
   */
  createBackend(type: BackendType): LLMBackend {
    const config = this.settings.backends[type];

    switch (type) {
      case 'llama-server':
        return new LlamaServerBackend(config.model);

      case 'ollama':
        return new OllamaBackend(
          (config as { baseUrl: string; model: string }).baseUrl,
          config.model
        );

      case 'lm-studio':
        return new LMStudioBackend(
          (config as { baseUrl: string; model: string }).baseUrl,
          config.model
        );

      default:
        throw new Error(`Unknown backend type: ${type}`);
    }
  }

  /**
   * Get the current active backend, creating it if necessary
   */
  async getBackend(): Promise<LLMBackend> {
    if (!this.currentBackend) {
      this.currentBackend = this.createBackend(this.settings.activeBackend);
      await this.currentBackend.start();
    }
    return this.currentBackend;
  }

  /**
   * Switch to a different backend
   */
  async switchBackend(type: BackendType): Promise<LLMBackend> {
    // Stop current backend if running
    if (this.currentBackend) {
      await this.currentBackend.stop();
      this.currentBackend = null;
    }

    // Update settings
    this.settings.activeBackend = type;

    // Create and start new backend
    this.currentBackend = this.createBackend(type);
    await this.currentBackend.start();

    return this.currentBackend;
  }

  /**
   * Update settings and optionally restart backend
   */
  updateSettings(settings: Settings, restartIfActive: boolean = false): void {
    const oldType = this.settings.activeBackend;
    this.settings = settings;

    if (restartIfActive && this.currentBackend && oldType !== settings.activeBackend) {
      // Will restart on next getBackend() call
      this.currentBackend.stop();
      this.currentBackend = null;
    }
  }

  /**
   * Check if the current backend is healthy
   */
  async isHealthy(): Promise<boolean> {
    if (!this.currentBackend) {
      return false;
    }
    return this.currentBackend.isHealthy();
  }

  /**
   * Get the current backend type
   */
  getCurrentType(): BackendType {
    return this.settings.activeBackend;
  }

  /**
   * Check health of a specific backend without switching
   */
  async checkBackendHealth(type: BackendType): Promise<boolean> {
    const backend = this.createBackend(type);
    try {
      return await backend.isHealthy();
    } catch {
      return false;
    }
  }

  /**
   * Stop all backends and clean up
   */
  async shutdown(): Promise<void> {
    if (this.currentBackend) {
      await this.currentBackend.stop();
      this.currentBackend = null;
    }
  }

  /**
   * Get current settings
   */
  getSettings(): Settings {
    return this.settings;
  }
}

/**
 * Singleton instance for global access
 */
let managerInstance: BackendManager | null = null;

export function getBackendManager(settings?: Settings): BackendManager {
  if (!managerInstance && settings) {
    managerInstance = new BackendManager(settings);
  }
  if (!managerInstance) {
    throw new Error('BackendManager not initialized. Provide settings on first call.');
  }
  return managerInstance;
}

export function resetBackendManager(): void {
  if (managerInstance) {
    managerInstance.shutdown();
    managerInstance = null;
  }
}
