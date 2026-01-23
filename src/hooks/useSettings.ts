import { useState, useEffect, useCallback } from 'react';
import type { Settings, BackendType } from '../types/llm';
import { DEFAULT_SETTINGS } from '../types/llm';

const STORAGE_KEY = 'govuk-prototyper-settings';

/**
 * Load settings from localStorage
 */
function loadSettings(): Settings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Merge with defaults to handle new fields
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        backends: {
          ...DEFAULT_SETTINGS.backends,
          ...parsed.backends,
        },
      };
    }
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
  return DEFAULT_SETTINGS;
}

/**
 * Save settings to localStorage
 */
function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save settings:', error);
  }
}

/**
 * useSettings hook - Manages persistent app settings
 *
 * Provides access to settings stored in localStorage with automatic
 * persistence on changes.
 */
export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);

  // Save to localStorage whenever settings change
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  /**
   * Update the entire settings object
   */
  const setSettings = useCallback((newSettings: Settings) => {
    setSettingsState(newSettings);
  }, []);

  /**
   * Update just the active backend
   */
  const setActiveBackend = useCallback((type: BackendType) => {
    setSettingsState((prev) => ({
      ...prev,
      activeBackend: type,
    }));
  }, []);

  /**
   * Update settings for a specific backend
   */
  const updateBackendSettings = useCallback(
    <T extends BackendType>(
      type: T,
      config: Partial<Settings['backends'][T]>
    ) => {
      setSettingsState((prev) => ({
        ...prev,
        backends: {
          ...prev.backends,
          [type]: {
            ...prev.backends[type],
            ...config,
          },
        },
      }));
    },
    []
  );

  /**
   * Reset settings to defaults
   */
  const resetSettings = useCallback(() => {
    setSettingsState(DEFAULT_SETTINGS);
  }, []);

  /**
   * Get the config for the active backend
   */
  const getActiveBackendConfig = useCallback(() => {
    return settings.backends[settings.activeBackend];
  }, [settings]);

  return {
    settings,
    setSettings,
    setActiveBackend,
    updateBackendSettings,
    resetSettings,
    getActiveBackendConfig,
  };
}
