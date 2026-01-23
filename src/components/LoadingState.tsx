/**
 * LoadingState Component
 *
 * Displays loading indicators for various states in the application.
 * Uses GOV.UK Design System colors and patterns.
 */

export type LoadingType =
  | 'server-starting'
  | 'generating'
  | 'loading-databases'
  | 'validating';

export interface LoadingStateProps {
  type: LoadingType;
  message?: string;
  progress?: string;
  showSpinner?: boolean;
}

const loadingMessages: Record<LoadingType, string> = {
  'server-starting': 'Starting LLM server...',
  generating: 'Generating HTML...',
  'loading-databases': 'Loading component documentation...',
  validating: 'Validating HTML...',
};

export function LoadingState({
  type,
  message,
  progress,
  showSpinner = true,
}: LoadingStateProps) {
  const displayMessage = message || loadingMessages[type];

  return (
    <div
      className="loading-state"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px',
        textAlign: 'center',
      }}
    >
      {showSpinner && <Spinner />}

      <p
        style={{
          marginTop: '16px',
          fontSize: '19px',
          fontWeight: 700,
          color: '#0b0c0c',
        }}
      >
        {displayMessage}
      </p>

      {progress && (
        <p
          style={{
            marginTop: '8px',
            fontSize: '16px',
            color: '#505a5f',
          }}
        >
          {progress}
        </p>
      )}

      {type === 'server-starting' && (
        <p
          style={{
            marginTop: '16px',
            fontSize: '14px',
            color: '#505a5f',
          }}
        >
          This may take a few moments on first launch.
        </p>
      )}

      {type === 'generating' && (
        <p
          style={{
            marginTop: '16px',
            fontSize: '14px',
            color: '#505a5f',
          }}
        >
          The model is generating GOV.UK compliant HTML.
        </p>
      )}
    </div>
  );
}

/**
 * Spinner Component
 *
 * Simple CSS-based spinner using GOV.UK blue.
 */
function Spinner() {
  return (
    <div
      className="spinner"
      style={{
        width: '40px',
        height: '40px',
        border: '4px solid #f3f2f1',
        borderTopColor: '#1d70b8',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }}
    >
      <style>
        {`
          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}
      </style>
    </div>
  );
}

/**
 * InlineLoading Component
 *
 * Smaller loading indicator for inline use.
 */
export function InlineLoading({ message }: { message?: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        color: '#505a5f',
        fontSize: '14px',
      }}
    >
      <span
        style={{
          width: '16px',
          height: '16px',
          border: '2px solid #f3f2f1',
          borderTopColor: '#1d70b8',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }}
      />
      {message && <span>{message}</span>}
    </span>
  );
}

/**
 * ServerStatus Component
 *
 * Displays the current server connection status.
 */
export interface ServerStatusProps {
  isConnected: boolean;
  isConnecting?: boolean;
  backendType?: string;
}

export function ServerStatus({
  isConnected,
  isConnecting,
  backendType,
}: ServerStatusProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 12px',
        backgroundColor: isConnected ? '#00703c' : isConnecting ? '#f47738' : '#d4351c',
        color: '#ffffff',
        borderRadius: '4px',
        fontSize: '14px',
      }}
    >
      <span
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: '#ffffff',
          animation: isConnecting ? 'pulse 1.5s infinite' : 'none',
        }}
      />
      <span>
        {isConnected
          ? `Connected${backendType ? ` (${backendType})` : ''}`
          : isConnecting
            ? 'Connecting...'
            : 'Disconnected'}
      </span>
      <style>
        {`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.4; }
          }
        `}
      </style>
    </div>
  );
}

export default LoadingState;
