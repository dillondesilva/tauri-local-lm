/**
 * ErrorState Component
 *
 * Displays error states with appropriate messaging and recovery actions.
 * Uses GOV.UK Design System patterns for error presentation.
 */

export type ErrorType =
  | 'connection'
  | 'generation'
  | 'validation'
  | 'timeout'
  | 'database'
  | 'unknown';

export interface ErrorStateProps {
  type: ErrorType;
  title?: string;
  message?: string;
  details?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  showRetry?: boolean;
}

const errorDefaults: Record<ErrorType, { title: string; message: string }> = {
  connection: {
    title: 'Connection error',
    message:
      'Unable to connect to the LLM server. Please check that the server is running.',
  },
  generation: {
    title: 'Generation failed',
    message:
      'The model encountered an error while generating HTML. Please try again with a different prompt.',
  },
  validation: {
    title: 'Validation error',
    message:
      'The generated HTML could not be validated. The output may not conform to GOV.UK standards.',
  },
  timeout: {
    title: 'Request timed out',
    message:
      'The generation took too long to complete. Try a simpler request or check server status.',
  },
  database: {
    title: 'Database error',
    message:
      'Failed to load component documentation. Some features may not work correctly.',
  },
  unknown: {
    title: 'Something went wrong',
    message: 'An unexpected error occurred. Please try again.',
  },
};

export function ErrorState({
  type,
  title,
  message,
  details,
  onRetry,
  onDismiss,
  showRetry = true,
}: ErrorStateProps) {
  const defaults = errorDefaults[type];
  const displayTitle = title || defaults.title;
  const displayMessage = message || defaults.message;

  return (
    <div
      className="error-state"
      role="alert"
      style={{
        padding: '20px',
        borderLeft: '5px solid #d4351c',
        backgroundColor: '#fff',
        marginBottom: '20px',
      }}
    >
      <h2
        style={{
          margin: '0 0 15px 0',
          fontSize: '24px',
          fontWeight: 700,
          color: '#d4351c',
        }}
      >
        {displayTitle}
      </h2>

      <p
        style={{
          margin: '0 0 15px 0',
          fontSize: '19px',
          color: '#0b0c0c',
        }}
      >
        {displayMessage}
      </p>

      {details && (
        <details
          style={{
            marginBottom: '15px',
          }}
        >
          <summary
            style={{
              cursor: 'pointer',
              color: '#1d70b8',
              fontSize: '16px',
            }}
          >
            Technical details
          </summary>
          <pre
            style={{
              marginTop: '10px',
              padding: '10px',
              backgroundColor: '#f3f2f1',
              fontSize: '14px',
              fontFamily: 'monospace',
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {details}
          </pre>
        </details>
      )}

      <div style={{ display: 'flex', gap: '10px' }}>
        {showRetry && onRetry && (
          <button
            onClick={onRetry}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor: '#00703c',
              border: 'none',
              borderRadius: '0',
              cursor: 'pointer',
              boxShadow: '0 2px 0 #002d18',
            }}
          >
            Try again
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              fontWeight: 700,
              color: '#0b0c0c',
              backgroundColor: '#f3f2f1',
              border: 'none',
              borderRadius: '0',
              cursor: 'pointer',
              boxShadow: '0 2px 0 #929191',
            }}
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * InlineError Component
 *
 * Smaller error display for inline use (e.g., form validation).
 */
export interface InlineErrorProps {
  message: string;
}

export function InlineError({ message }: InlineErrorProps) {
  return (
    <span
      style={{
        display: 'block',
        padding: '4px 0',
        fontSize: '16px',
        fontWeight: 700,
        color: '#d4351c',
      }}
    >
      <span style={{ marginRight: '5px' }}>Error:</span>
      {message}
    </span>
  );
}

/**
 * ErrorBanner Component
 *
 * Full-width error banner for critical errors.
 */
export interface ErrorBannerProps {
  title: string;
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ title, message, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      style={{
        padding: '15px 20px',
        backgroundColor: '#d4351c',
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <div>
        <strong style={{ display: 'block', marginBottom: '5px' }}>{title}</strong>
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          aria-label="Dismiss error"
          style={{
            padding: '8px 12px',
            fontSize: '14px',
            color: '#d4351c',
            backgroundColor: '#ffffff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

/**
 * ConnectionError Component
 *
 * Specialized error display for connection issues with troubleshooting tips.
 */
export interface ConnectionErrorProps {
  backendType: string;
  onRetry: () => void;
  onOpenSettings: () => void;
}

export function ConnectionError({
  backendType,
  onRetry,
  onOpenSettings,
}: ConnectionErrorProps) {
  const tips: Record<string, string[]> = {
    'llama-server': [
      'The bundled server should start automatically',
      'Check if the application has permission to run background processes',
      'Try restarting the application',
    ],
    ollama: [
      'Ensure Ollama is installed and running',
      'Run "ollama serve" in a terminal',
      'Check that Ollama is listening on port 11434',
    ],
    'lm-studio': [
      'Ensure LM Studio is running',
      'Start the local server in LM Studio settings',
      'Check that the server is listening on port 1234',
    ],
  };

  const currentTips = tips[backendType] || tips['llama-server'];

  return (
    <div
      style={{
        padding: '20px',
        border: '1px solid #b1b4b6',
        borderRadius: '4px',
        backgroundColor: '#ffffff',
      }}
    >
      <h3
        style={{
          margin: '0 0 15px 0',
          fontSize: '19px',
          fontWeight: 700,
          color: '#d4351c',
        }}
      >
        Cannot connect to {backendType}
      </h3>

      <p style={{ margin: '0 0 15px 0', fontSize: '16px' }}>
        Try the following:
      </p>

      <ul
        style={{
          margin: '0 0 20px 0',
          paddingLeft: '20px',
          fontSize: '16px',
        }}
      >
        {currentTips.map((tip, idx) => (
          <li key={idx} style={{ marginBottom: '8px' }}>
            {tip}
          </li>
        ))}
      </ul>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          onClick={onRetry}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            fontWeight: 700,
            color: '#ffffff',
            backgroundColor: '#1d70b8',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Retry connection
        </button>
        <button
          onClick={onOpenSettings}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            fontWeight: 700,
            color: '#1d70b8',
            backgroundColor: '#ffffff',
            border: '2px solid #1d70b8',
            cursor: 'pointer',
          }}
        >
          Open settings
        </button>
      </div>
    </div>
  );
}

export default ErrorState;
