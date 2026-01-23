import { useState, useEffect, useCallback, useRef } from 'react';
import type { BackendType, LLMBackend, Settings, BackendStatus, GenerationOptions } from '../types/llm';
import { BackendManager } from '../services/BackendManager';

/**
 * useLLMBackend hook - Manages LLM backend lifecycle and operations
 *
 * Provides:
 * - Backend initialization and health monitoring
 * - Seamless backend switching
 * - Generation methods (sync and streaming)
 * - Status reporting
 */
export function useLLMBackend(settings: Settings) {
  const [status, setStatus] = useState<BackendStatus>({
    type: settings.activeBackend,
    isConnected: false,
    isStarting: true,
  });

  const managerRef = useRef<BackendManager | null>(null);
  const healthCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize backend manager
  useEffect(() => {
    managerRef.current = new BackendManager(settings);

    // Start the initial backend
    const initBackend = async () => {
      setStatus((prev) => ({ ...prev, isStarting: true, error: undefined }));

      try {
        await managerRef.current!.getBackend();

        // Start health check polling
        startHealthCheck();
      } catch (error) {
        setStatus((prev) => ({
          ...prev,
          isStarting: false,
          isConnected: false,
          error: error instanceof Error ? error.message : 'Failed to start backend',
        }));
      }
    };

    initBackend();

    // Cleanup on unmount
    return () => {
      stopHealthCheck();
      managerRef.current?.shutdown();
    };
  }, []); // Only run on mount

  // Update manager settings when they change
  useEffect(() => {
    if (managerRef.current) {
      managerRef.current.updateSettings(settings, false);
    }
  }, [settings]);

  /**
   * Start health check polling
   */
  const startHealthCheck = useCallback(() => {
    stopHealthCheck();

    const checkHealth = async () => {
      if (!managerRef.current) return;

      try {
        const isHealthy = await managerRef.current.isHealthy();
        setStatus((prev) => ({
          ...prev,
          isConnected: isHealthy,
          isStarting: false,
          error: isHealthy ? undefined : prev.error,
        }));
      } catch {
        setStatus((prev) => ({
          ...prev,
          isConnected: false,
          isStarting: false,
        }));
      }
    };

    // Check immediately, then poll
    checkHealth();
    healthCheckRef.current = setInterval(checkHealth, 2000);
  }, []);

  /**
   * Stop health check polling
   */
  const stopHealthCheck = useCallback(() => {
    if (healthCheckRef.current) {
      clearInterval(healthCheckRef.current);
      healthCheckRef.current = null;
    }
  }, []);

  /**
   * Switch to a different backend
   */
  const switchBackend = useCallback(async (type: BackendType) => {
    if (!managerRef.current) return;

    setStatus({
      type,
      isConnected: false,
      isStarting: true,
      error: undefined,
    });

    try {
      await managerRef.current.switchBackend(type);
      startHealthCheck();
    } catch (error) {
      setStatus({
        type,
        isConnected: false,
        isStarting: false,
        error: error instanceof Error ? error.message : 'Failed to switch backend',
      });
    }
  }, [startHealthCheck]);

  /**
   * Generate a response (non-streaming)
   */
  const generate = useCallback(async (
    prompt: string,
    options?: GenerationOptions
  ): Promise<string> => {
    if (!managerRef.current) {
      throw new Error('Backend not initialized');
    }

    const backend = await managerRef.current.getBackend();
    return backend.generate(prompt, options);
  }, []);

  /**
   * Generate a streaming response
   */
  const generateStream = useCallback(async (
    prompt: string,
    onToken: (token: string) => void,
    options?: GenerationOptions
  ): Promise<void> => {
    if (!managerRef.current) {
      throw new Error('Backend not initialized');
    }

    const backend = await managerRef.current.getBackend();
    return backend.generateStream(prompt, onToken, options);
  }, []);

  /**
   * Test connection to a specific backend without switching
   */
  const testConnection = useCallback(async (type: BackendType): Promise<boolean> => {
    if (!managerRef.current) return false;
    return managerRef.current.checkBackendHealth(type);
  }, []);

  /**
   * Retry connection to the current backend
   */
  const retryConnection = useCallback(async () => {
    if (!managerRef.current) return;

    setStatus((prev) => ({
      ...prev,
      isStarting: true,
      error: undefined,
    }));

    try {
      await managerRef.current.getBackend();
      startHealthCheck();
    } catch (error) {
      setStatus((prev) => ({
        ...prev,
        isStarting: false,
        isConnected: false,
        error: error instanceof Error ? error.message : 'Failed to connect',
      }));
    }
  }, [startHealthCheck]);

  /**
   * Get the current backend instance (for advanced use)
   */
  const getBackend = useCallback(async (): Promise<LLMBackend | null> => {
    if (!managerRef.current) return null;
    return managerRef.current.getBackend();
  }, []);

  return {
    status,
    switchBackend,
    generate,
    generateStream,
    testConnection,
    retryConnection,
    getBackend,
    isReady: status.isConnected && !status.isStarting,
  };
}
