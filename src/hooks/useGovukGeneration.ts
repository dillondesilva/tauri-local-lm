/**
 * useGovukGeneration Hook
 *
 * React hook for generating GOV.UK components and pages using the Rust backend.
 * Provides streaming support and automatic HTML cleanup.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  BackendConfig,
  GenerationResponse,
  startLlmServer,
  stopLlmServer,
  checkLlmHealth,
  generateComponent,
  generatePage,
  refineHtml,
  generateWithStreaming,
  onLlmError,
  onLlmTerminated,
} from '../lib/tauri-commands';

export interface GenerationStatus {
  isGenerating: boolean;
  isStreaming: boolean;
  progress: string;
  error?: string;
}

export interface GovukGenerationResult {
  html: string;
  tokensGenerated: number;
  generationTimeMs: number;
}

export function useGovukGeneration(initialConfig?: BackendConfig) {
  const [status, setStatus] = useState<GenerationStatus>({
    isGenerating: false,
    isStreaming: false,
    progress: '',
  });

  const [serverReady, setServerReady] = useState(false);
  const [streamedContent, setStreamedContent] = useState('');
  const unlistenErrorRef = useRef<(() => void) | null>(null);
  const unlistenTermRef = useRef<(() => void) | null>(null);

  // Initialize server and event listeners
  useEffect(() => {
    const init = async () => {
      // Set up error listener
      unlistenErrorRef.current = await onLlmError((error) => {
        setStatus((prev) => ({ ...prev, error }));
      });

      // Set up termination listener
      unlistenTermRef.current = await onLlmTerminated(() => {
        setServerReady(false);
        setStatus((prev) => ({
          ...prev,
          isGenerating: false,
          error: 'LLM server terminated unexpectedly',
        }));
      });

      // Start server if config provided
      if (initialConfig) {
        try {
          await startLlmServer(initialConfig);
          // Poll for health
          const checkHealth = async () => {
            const healthy = await checkLlmHealth();
            setServerReady(healthy);
            if (!healthy) {
              setTimeout(checkHealth, 2000);
            }
          };
          checkHealth();
        } catch (error) {
          setStatus((prev) => ({
            ...prev,
            error: error instanceof Error ? error.message : 'Failed to start server',
          }));
        }
      }
    };

    init();

    return () => {
      unlistenErrorRef.current?.();
      unlistenTermRef.current?.();
    };
  }, [initialConfig]);

  /**
   * Generate a GOV.UK component
   */
  const generateGovukComponent = useCallback(
    async (
      request: string,
      options?: {
        componentDocs?: string;
        stream?: boolean;
        onToken?: (token: string) => void;
      }
    ): Promise<GovukGenerationResult> => {
      setStatus({
        isGenerating: true,
        isStreaming: options?.stream ?? false,
        progress: 'Generating component...',
      });
      setStreamedContent('');

      try {
        let response: GenerationResponse;

        if (options?.stream && options?.onToken) {
          response = await generateWithStreaming(
            'component',
            { request, componentDocs: options.componentDocs },
            (token) => {
              setStreamedContent((prev) => prev + token);
              options.onToken?.(token);
            }
          );
        } else {
          response = await generateComponent(
            request,
            options?.componentDocs,
            false
          );
        }

        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: 'Complete',
        });

        return {
          html: response.content,
          tokensGenerated: response.tokens_generated,
          generationTimeMs: response.generation_time_ms,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Generation failed';
        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: '',
          error: errorMessage,
        });
        throw error;
      }
    },
    []
  );

  /**
   * Generate a GOV.UK page
   */
  const generateGovukPage = useCallback(
    async (
      request: string,
      options?: {
        pageContext?: string;
        existingPages?: string[];
        stream?: boolean;
        onToken?: (token: string) => void;
      }
    ): Promise<GovukGenerationResult> => {
      setStatus({
        isGenerating: true,
        isStreaming: options?.stream ?? false,
        progress: 'Generating page...',
      });
      setStreamedContent('');

      try {
        let response: GenerationResponse;

        if (options?.stream && options?.onToken) {
          response = await generateWithStreaming(
            'page',
            {
              request,
              pageContext: options.pageContext,
              existingPages: options.existingPages,
            },
            (token) => {
              setStreamedContent((prev) => prev + token);
              options.onToken?.(token);
            }
          );
        } else {
          response = await generatePage(
            request,
            options?.pageContext,
            options?.existingPages,
            false
          );
        }

        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: 'Complete',
        });

        return {
          html: response.content,
          tokensGenerated: response.tokens_generated,
          generationTimeMs: response.generation_time_ms,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Generation failed';
        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: '',
          error: errorMessage,
        });
        throw error;
      }
    },
    []
  );

  /**
   * Refine existing HTML
   */
  const refineGovukHtml = useCallback(
    async (
      originalHtml: string,
      refinementRequest: string,
      options?: {
        stream?: boolean;
        onToken?: (token: string) => void;
      }
    ): Promise<GovukGenerationResult> => {
      setStatus({
        isGenerating: true,
        isStreaming: options?.stream ?? false,
        progress: 'Refining HTML...',
      });
      setStreamedContent('');

      try {
        let response: GenerationResponse;

        if (options?.stream && options?.onToken) {
          response = await generateWithStreaming(
            'refine',
            { originalHtml, refinementRequest },
            (token) => {
              setStreamedContent((prev) => prev + token);
              options.onToken?.(token);
            }
          );
        } else {
          response = await refineHtml(originalHtml, refinementRequest, false);
        }

        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: 'Complete',
        });

        return {
          html: response.content,
          tokensGenerated: response.tokens_generated,
          generationTimeMs: response.generation_time_ms,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Refinement failed';
        setStatus({
          isGenerating: false,
          isStreaming: false,
          progress: '',
          error: errorMessage,
        });
        throw error;
      }
    },
    []
  );

  /**
   * Clear any errors
   */
  const clearError = useCallback(() => {
    setStatus((prev) => ({ ...prev, error: undefined }));
  }, []);

  return {
    // Status
    status,
    serverReady,
    streamedContent,

    // Actions
    generateGovukComponent,
    generateGovukPage,
    refineGovukHtml,
    clearError,

    // Server control
    startServer: startLlmServer,
    stopServer: stopLlmServer,
    checkHealth: checkLlmHealth,
  };
}
