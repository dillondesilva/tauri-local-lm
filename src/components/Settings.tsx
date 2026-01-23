import { useState } from 'react';
import type { BackendType, Settings as SettingsType } from '../types/llm';

interface SettingsProps {
  settings: SettingsType;
  onSettingsChange: (settings: SettingsType) => void;
  onBackendSwitch: (type: BackendType) => Promise<void>;
  onTestConnection: (type: BackendType) => Promise<boolean>;
  currentBackendStatus: {
    type: BackendType;
    isConnected: boolean;
    isStarting: boolean;
    error?: string;
  };
  onClose: () => void;
}

const BACKEND_INFO: Record<BackendType, { name: string; description: string }> = {
  'llama-server': {
    name: 'Bundled (llama-server)',
    description: 'Uses the bundled llama.cpp server. Works out of the box.',
  },
  'ollama': {
    name: 'Ollama',
    description: 'Connect to your local Ollama installation. Requires Ollama to be running.',
  },
  'lm-studio': {
    name: 'LM Studio',
    description: 'Connect to LM Studio. Requires LM Studio with a loaded model.',
  },
};

export function Settings({
  settings,
  onSettingsChange,
  onBackendSwitch,
  onTestConnection,
  currentBackendStatus,
  onClose,
}: SettingsProps) {
  const [testResults, setTestResults] = useState<Record<BackendType, boolean | null>>({
    'llama-server': null,
    'ollama': null,
    'lm-studio': null,
  });
  const [testing, setTesting] = useState<BackendType | null>(null);
  const [localSettings, setLocalSettings] = useState<SettingsType>(settings);

  const handleBackendSelect = async (type: BackendType) => {
    if (type === currentBackendStatus.type) return;

    setLocalSettings((prev) => ({
      ...prev,
      activeBackend: type,
    }));

    await onBackendSwitch(type);
    onSettingsChange({
      ...localSettings,
      activeBackend: type,
    });
  };

  const handleTestConnection = async (type: BackendType) => {
    setTesting(type);
    try {
      const result = await onTestConnection(type);
      setTestResults((prev) => ({ ...prev, [type]: result }));
    } catch {
      setTestResults((prev) => ({ ...prev, [type]: false }));
    } finally {
      setTesting(null);
    }
  };

  const handleModelChange = (type: BackendType, model: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      backends: {
        ...prev.backends,
        [type]: {
          ...prev.backends[type],
          model,
        },
      },
    }));
  };

  const handleUrlChange = (type: 'ollama' | 'lm-studio', baseUrl: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      backends: {
        ...prev.backends,
        [type]: {
          ...prev.backends[type],
          baseUrl,
        },
      },
    }));
  };

  const handleSave = () => {
    onSettingsChange(localSettings);
    onClose();
  };

  const getStatusIndicator = (type: BackendType) => {
    if (type === currentBackendStatus.type) {
      if (currentBackendStatus.isStarting) {
        return <span style={{ color: '#f0ad4e' }}>Starting...</span>;
      }
      if (currentBackendStatus.isConnected) {
        return <span style={{ color: '#5cb85c' }}>Connected</span>;
      }
      return <span style={{ color: '#d9534f' }}>Disconnected</span>;
    }

    const result = testResults[type];
    if (result === null) return null;
    return result ? (
      <span style={{ color: '#5cb85c' }}>Available</span>
    ) : (
      <span style={{ color: '#d9534f' }}>Unavailable</span>
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '1.5rem',
          maxWidth: '500px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.5rem',
          }}
        >
          <h2 style={{ margin: 0 }}>Settings</h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '1.5rem',
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        <h3 style={{ marginBottom: '1rem' }}>LLM Backend</h3>

        {(Object.keys(BACKEND_INFO) as BackendType[]).map((type) => (
          <div
            key={type}
            style={{
              border: `2px solid ${
                localSettings.activeBackend === type ? '#0066cc' : '#ddd'
              }`,
              borderRadius: '8px',
              padding: '1rem',
              marginBottom: '1rem',
              cursor: 'pointer',
            }}
            onClick={() => handleBackendSelect(type)}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="radio"
                  name="backend"
                  checked={localSettings.activeBackend === type}
                  onChange={() => handleBackendSelect(type)}
                />
                <strong>{BACKEND_INFO[type].name}</strong>
              </div>
              {getStatusIndicator(type)}
            </div>

            <p
              style={{
                margin: '0.5rem 0',
                fontSize: '0.875rem',
                color: '#666',
              }}
            >
              {BACKEND_INFO[type].description}
            </p>

            {/* Backend-specific settings */}
            <div
              style={{ marginTop: '0.75rem' }}
              onClick={(e) => e.stopPropagation()}
            >
              {type === 'llama-server' && (
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.875rem',
                      marginBottom: '0.25rem',
                    }}
                  >
                    HuggingFace Model:
                  </label>
                  <input
                    type="text"
                    value={localSettings.backends['llama-server'].model}
                    onChange={(e) => handleModelChange(type, e.target.value)}
                    placeholder="e.g., second-state/StarCoder2-3B-GGUF"
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '4px',
                      border: '1px solid #ccc',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}

              {(type === 'ollama' || type === 'lm-studio') && (
                <>
                  <div style={{ marginBottom: '0.5rem' }}>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        marginBottom: '0.25rem',
                      }}
                    >
                      Server URL:
                    </label>
                    <input
                      type="text"
                      value={localSettings.backends[type].baseUrl}
                      onChange={(e) => handleUrlChange(type, e.target.value)}
                      placeholder={
                        type === 'ollama'
                          ? 'http://127.0.0.1:11434'
                          : 'http://127.0.0.1:1234'
                      }
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        borderRadius: '4px',
                        border: '1px solid #ccc',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        marginBottom: '0.25rem',
                      }}
                    >
                      Model:
                    </label>
                    <input
                      type="text"
                      value={localSettings.backends[type].model}
                      onChange={(e) => handleModelChange(type, e.target.value)}
                      placeholder={
                        type === 'ollama' ? 'starcoder2:3b' : 'local-model'
                      }
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        borderRadius: '4px',
                        border: '1px solid #ccc',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </>
              )}

              {type !== localSettings.activeBackend && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTestConnection(type);
                  }}
                  disabled={testing === type}
                  style={{
                    marginTop: '0.75rem',
                    padding: '0.5rem 1rem',
                    backgroundColor: '#f5f5f5',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    cursor: testing === type ? 'not-allowed' : 'pointer',
                  }}
                >
                  {testing === type ? 'Testing...' : 'Test Connection'}
                </button>
              )}
            </div>
          </div>
        ))}

        {currentBackendStatus.error && (
          <div
            style={{
              backgroundColor: '#fee',
              border: '1px solid #fcc',
              borderRadius: '4px',
              padding: '0.75rem',
              marginBottom: '1rem',
              color: '#c00',
            }}
          >
            <strong>Error:</strong> {currentBackendStatus.error}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.5rem',
            marginTop: '1.5rem',
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ccc',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#0066cc',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
