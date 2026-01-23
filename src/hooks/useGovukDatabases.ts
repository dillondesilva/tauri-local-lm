/**
 * useGovukDatabases Hook
 *
 * Handles loading the GOV.UK component and CSS databases on app startup.
 * These databases power the RAG system and CSS validation.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  loadComponentDatabase,
  loadCssDatabase,
  isComponentDatabaseLoaded,
  isCssDatabaseLoaded,
} from '../lib/tauri-commands';

export interface DatabaseStatus {
  componentsLoaded: boolean;
  cssLoaded: boolean;
  isLoading: boolean;
  error?: string;
}

// Embedded database content - these would normally be loaded from resources
// For now, we'll fetch them from the Tauri resources directory
const COMPONENTS_DB_PATH = 'govuk-components/components.json';
const CSS_DB_PATH = 'govuk-components/css-classes.json';

export function useGovukDatabases() {
  const [status, setStatus] = useState<DatabaseStatus>({
    componentsLoaded: false,
    cssLoaded: false,
    isLoading: true,
  });

  /**
   * Load databases from Tauri resources
   */
  const loadDatabases = useCallback(async () => {
    setStatus((prev) => ({ ...prev, isLoading: true, error: undefined }));

    try {
      // Check if already loaded
      const [compLoaded, cssLoaded] = await Promise.all([
        isComponentDatabaseLoaded(),
        isCssDatabaseLoaded(),
      ]);

      if (compLoaded && cssLoaded) {
        setStatus({
          componentsLoaded: true,
          cssLoaded: true,
          isLoading: false,
        });
        return;
      }

      // Load component database
      if (!compLoaded) {
        try {
          const componentsJson = await fetchResourceFile(COMPONENTS_DB_PATH);
          await loadComponentDatabase(componentsJson);
        } catch (err) {
          console.warn('Failed to load components database:', err);
          // Continue - this is not fatal
        }
      }

      // Load CSS database
      if (!cssLoaded) {
        try {
          const cssJson = await fetchResourceFile(CSS_DB_PATH);
          await loadCssDatabase(cssJson);
        } catch (err) {
          console.warn('Failed to load CSS database:', err);
          // Continue - this is not fatal
        }
      }

      // Check final status
      const [finalCompLoaded, finalCssLoaded] = await Promise.all([
        isComponentDatabaseLoaded(),
        isCssDatabaseLoaded(),
      ]);

      setStatus({
        componentsLoaded: finalCompLoaded,
        cssLoaded: finalCssLoaded,
        isLoading: false,
      });
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load databases',
      }));
    }
  }, []);

  /**
   * Reload databases (for retry scenarios)
   */
  const reloadDatabases = useCallback(async () => {
    await loadDatabases();
  }, [loadDatabases]);

  // Load on mount
  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  return {
    status,
    reloadDatabases,
  };
}

/**
 * Fetch a file from Tauri resources
 *
 * In development, we can try to fetch from the resources path.
 * In production, Tauri bundles these files.
 */
async function fetchResourceFile(path: string): Promise<string> {
  // Try using the Tauri resource API
  try {
    const { resolveResource } = await import('@tauri-apps/api/path');
    const { readTextFile } = await import('@tauri-apps/plugin-fs');

    const resourcePath = await resolveResource(path);
    const content = await readTextFile(resourcePath);
    return content;
  } catch {
    // Fallback: try fetching from public directory (dev mode)
    try {
      const response = await fetch(`/${path}`);
      if (response.ok) {
        return await response.text();
      }
    } catch {
      // Ignore fetch errors
    }

    // If both fail, throw an error
    throw new Error(`Could not load resource: ${path}`);
  }
}

export default useGovukDatabases;
