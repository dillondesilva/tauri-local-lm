/**
 * ChatMessage Component
 *
 * Displays a single message in the chat interface with GOV.UK styling.
 * Supports user and assistant messages with different visual treatments.
 */

import { ValidationResult } from '../lib/tauri-commands';

export interface ChatMessageProps {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
  isGenerating?: boolean;
  validation?: ValidationResult;
  onCopyHtml?: () => void;
  onRefine?: () => void;
}

export function ChatMessage({
  role,
  content,
  timestamp,
  isGenerating,
  validation,
  onCopyHtml,
  onRefine,
}: ChatMessageProps) {
  const isUser = role === 'user';
  const isAssistant = role === 'assistant';

  return (
    <div
      className={`chat-message chat-message--${role}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        padding: '16px',
        marginBottom: '16px',
        borderRadius: '4px',
        backgroundColor: isUser ? '#f3f2f1' : '#ffffff',
        border: isUser ? 'none' : '1px solid #b1b4b6',
      }}
    >
      {/* Message header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <span
          style={{
            fontWeight: 700,
            fontSize: '14px',
            color: '#505a5f',
            textTransform: 'uppercase',
            letterSpacing: '1px',
          }}
        >
          {isUser ? 'You' : 'Assistant'}
        </span>
        {timestamp && (
          <span
            style={{
              fontSize: '12px',
              color: '#505a5f',
            }}
          >
            {timestamp.toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* Message content */}
      <div
        style={{
          fontSize: '16px',
          lineHeight: '1.5',
          color: '#0b0c0c',
        }}
      >
        {isGenerating ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>{content}</span>
            <span className="generating-indicator" style={{ color: '#1d70b8' }}>
              ...
            </span>
          </div>
        ) : isAssistant && content.includes('<') ? (
          // Render HTML preview for assistant messages containing HTML
          <div>
            <pre
              style={{
                backgroundColor: '#f3f2f1',
                padding: '12px',
                borderRadius: '4px',
                overflow: 'auto',
                fontSize: '14px',
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              <code>{content}</code>
            </pre>
          </div>
        ) : (
          <p style={{ margin: 0 }}>{content}</p>
        )}
      </div>

      {/* Validation status */}
      {validation && isAssistant && (
        <ValidationStatus validation={validation} />
      )}

      {/* Action buttons for assistant messages */}
      {isAssistant && !isGenerating && content && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid #b1b4b6',
          }}
        >
          {onCopyHtml && (
            <button
              onClick={onCopyHtml}
              style={{
                padding: '8px 12px',
                fontSize: '14px',
                backgroundColor: '#f3f2f1',
                border: '1px solid #505a5f',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Copy HTML
            </button>
          )}
          {onRefine && (
            <button
              onClick={onRefine}
              style={{
                padding: '8px 12px',
                fontSize: '14px',
                backgroundColor: '#f3f2f1',
                border: '1px solid #505a5f',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Refine
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * ValidationStatus Component
 *
 * Displays validation results for generated HTML.
 */
function ValidationStatus({ validation }: { validation: ValidationResult }) {
  const { is_valid, errors, warnings, stats } = validation;

  if (is_valid && warnings.length === 0) {
    return (
      <div
        style={{
          marginTop: '12px',
          padding: '8px 12px',
          backgroundColor: '#00703c',
          color: '#ffffff',
          borderRadius: '4px',
          fontSize: '14px',
        }}
      >
        Valid GOV.UK HTML ({stats.valid_govuk_classes} classes validated)
      </div>
    );
  }

  return (
    <div style={{ marginTop: '12px' }}>
      {/* Errors */}
      {errors.length > 0 && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: '#d4351c',
            color: '#ffffff',
            borderRadius: '4px',
            marginBottom: '8px',
          }}
        >
          <strong>Validation Errors ({errors.length}):</strong>
          <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
            {errors.slice(0, 3).map((error, idx) => (
              <li key={idx} style={{ fontSize: '14px' }}>
                {error.message}
                {error.suggestion && (
                  <span style={{ opacity: 0.8 }}>
                    {' '}
                    (Did you mean: {error.suggestion}?)
                  </span>
                )}
              </li>
            ))}
            {errors.length > 3 && (
              <li style={{ fontSize: '14px', fontStyle: 'italic' }}>
                ...and {errors.length - 3} more
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Warnings */}
      {warnings.length > 0 && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: '#f47738',
            color: '#ffffff',
            borderRadius: '4px',
          }}
        >
          <strong>Warnings ({warnings.length}):</strong>
          <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
            {warnings.slice(0, 3).map((warning, idx) => (
              <li key={idx} style={{ fontSize: '14px' }}>
                {warning.message}
              </li>
            ))}
            {warnings.length > 3 && (
              <li style={{ fontSize: '14px', fontStyle: 'italic' }}>
                ...and {warnings.length - 3} more
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Stats */}
      <div
        style={{
          marginTop: '8px',
          fontSize: '12px',
          color: '#505a5f',
        }}
      >
        Classes: {stats.total_classes} total, {stats.govuk_classes} GOV.UK,{' '}
        {stats.valid_govuk_classes} valid
      </div>
    </div>
  );
}

export default ChatMessage;
