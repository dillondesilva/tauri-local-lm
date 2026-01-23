/**
 * ValidationPanel Component
 *
 * Displays HTML validation results including errors, warnings, and stats.
 * Provides auto-fix functionality for common issues.
 */

import { useState } from 'react';
import type {
  ValidationResult,
  ValidationError,
  ValidationWarning,
  AutoFixResult,
} from '../hooks/useValidation';

export interface ValidationPanelProps {
  /** Validation result to display */
  result: ValidationResult | null;
  /** Whether validation is in progress */
  isValidating: boolean;
  /** Callback to run validation */
  onValidate: () => void;
  /** Callback to auto-fix issues */
  onAutoFix: () => Promise<AutoFixResult>;
  /** Whether the panel is collapsed */
  collapsed?: boolean;
  /** Callback to toggle collapsed state */
  onToggleCollapse?: () => void;
  /** Error message if validation failed */
  error?: string | null;
}

/**
 * Error item component
 */
function ErrorItem({ error }: { error: ValidationError }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        marginBottom: '8px',
        backgroundColor: '#ffffff',
        border: '1px solid #d4351c',
        borderRadius: '4px',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            padding: '2px 6px',
            fontSize: '11px',
            fontWeight: 700,
            backgroundColor: '#d4351c',
            color: '#ffffff',
            borderRadius: '2px',
            textTransform: 'uppercase',
          }}
        >
          Error
        </span>
        <span
          style={{
            flex: 1,
            fontSize: '14px',
            color: '#0b0c0c',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {error.message}
        </span>
        <span style={{ fontSize: '12px', color: '#505a5f' }}>
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </button>

      {expanded && (
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid #b1b4b6',
            backgroundColor: '#f3f2f1',
          }}
        >
          <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#0b0c0c' }}>
            <strong>Type:</strong> {error.error_type}
          </p>

          {error.class_name && (
            <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#0b0c0c' }}>
              <strong>Class:</strong>{' '}
              <code
                style={{
                  padding: '2px 6px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #b1b4b6',
                  borderRadius: '2px',
                  fontFamily: 'monospace',
                }}
              >
                {error.class_name}
              </code>
            </p>
          )}

          {error.suggestion && (
            <p style={{ margin: 0, fontSize: '14px', color: '#00703c' }}>
              <strong>Suggestion:</strong> Did you mean{' '}
              <code
                style={{
                  padding: '2px 6px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #00703c',
                  borderRadius: '2px',
                  fontFamily: 'monospace',
                }}
              >
                {error.suggestion}
              </code>
              ?
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Warning item component
 */
function WarningItem({ warning }: { warning: ValidationWarning }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        marginBottom: '8px',
        backgroundColor: '#ffffff',
        border: '1px solid #f47738',
        borderRadius: '4px',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            padding: '2px 6px',
            fontSize: '11px',
            fontWeight: 700,
            backgroundColor: '#f47738',
            color: '#0b0c0c',
            borderRadius: '2px',
            textTransform: 'uppercase',
          }}
        >
          Warning
        </span>
        <span
          style={{
            flex: 1,
            fontSize: '14px',
            color: '#0b0c0c',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {warning.message}
        </span>
        <span style={{ fontSize: '12px', color: '#505a5f' }}>
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </button>

      {expanded && (
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid #b1b4b6',
            backgroundColor: '#f3f2f1',
          }}
        >
          <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#0b0c0c' }}>
            <strong>Type:</strong> {warning.warning_type}
          </p>

          {warning.class_name && (
            <p style={{ margin: 0, fontSize: '14px', color: '#0b0c0c' }}>
              <strong>Class:</strong>{' '}
              <code
                style={{
                  padding: '2px 6px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #b1b4b6',
                  borderRadius: '2px',
                  fontFamily: 'monospace',
                }}
              >
                {warning.class_name}
              </code>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ValidationPanel({
  result,
  isValidating,
  onValidate,
  onAutoFix,
  collapsed = false,
  onToggleCollapse,
  error,
}: ValidationPanelProps) {
  const [isFixing, setIsFixing] = useState(false);
  const [fixResult, setFixResult] = useState<AutoFixResult | null>(null);

  const hasErrors = (result?.errors.length ?? 0) > 0;
  const hasWarnings = (result?.warnings.length ?? 0) > 0;
  const hasIssues = hasErrors || hasWarnings;

  const handleAutoFix = async () => {
    setIsFixing(true);
    setFixResult(null);
    try {
      const result = await onAutoFix();
      setFixResult(result);
    } finally {
      setIsFixing(false);
    }
  };

  if (collapsed) {
    return (
      <div
        style={{
          width: '48px',
          backgroundColor: '#f3f2f1',
          borderLeft: '1px solid #b1b4b6',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: '12px',
        }}
      >
        <button
          onClick={onToggleCollapse}
          style={{
            width: '36px',
            height: '36px',
            backgroundColor: result
              ? hasErrors
                ? '#d4351c'
                : hasWarnings
                ? '#f47738'
                : '#00703c'
              : '#b1b4b6',
            color: '#ffffff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
            fontWeight: 700,
          }}
          title={`Validation: ${result?.errors.length ?? 0} errors, ${result?.warnings.length ?? 0} warnings`}
        >
          {result ? (hasIssues ? (result.errors.length + result.warnings.length) : '\u2713') : '?'}
        </button>

        <div
          style={{
            marginTop: '8px',
            fontSize: '10px',
            color: '#505a5f',
            textAlign: 'center',
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
          }}
        >
          Validate
        </div>
      </div>
    );
  }

  return (
    <aside
      style={{
        width: '320px',
        backgroundColor: '#f3f2f1',
        borderLeft: '1px solid #b1b4b6',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px',
          borderBottom: '1px solid #b1b4b6',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h2
            style={{
              margin: 0,
              fontSize: '16px',
              fontWeight: 700,
              color: '#0b0c0c',
            }}
          >
            Validation
          </h2>

          {/* Status indicator */}
          {result && (
            <span
              style={{
                padding: '2px 6px',
                fontSize: '11px',
                fontWeight: 700,
                backgroundColor: hasErrors
                  ? '#d4351c'
                  : hasWarnings
                  ? '#f47738'
                  : '#00703c',
                color: hasWarnings && !hasErrors ? '#0b0c0c' : '#ffffff',
                borderRadius: '2px',
              }}
            >
              {hasIssues
                ? `${result.errors.length} errors, ${result.warnings.length} warnings`
                : 'Valid'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={onValidate}
            disabled={isValidating}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor: isValidating ? '#b1b4b6' : '#1d70b8',
              border: 'none',
              borderRadius: '4px',
              cursor: isValidating ? 'not-allowed' : 'pointer',
            }}
          >
            {isValidating ? 'Validating...' : 'Validate'}
          </button>

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              style={{
                width: '28px',
                height: '28px',
                backgroundColor: '#ffffff',
                border: '1px solid #b1b4b6',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
              }}
              title="Collapse panel"
            >
              &raquo;
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px',
        }}
      >
        {/* Error state */}
        {error && (
          <div
            style={{
              padding: '12px',
              backgroundColor: '#d4351c',
              color: '#ffffff',
              borderRadius: '4px',
              marginBottom: '12px',
            }}
          >
            {error}
          </div>
        )}

        {/* Loading state */}
        {isValidating && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              color: '#505a5f',
            }}
          >
            Validating HTML...
          </div>
        )}

        {/* No results yet */}
        {!isValidating && !result && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              color: '#505a5f',
            }}
          >
            <p style={{ margin: '0 0 12px 0' }}>
              Click "Validate" to check HTML
            </p>
            <p style={{ margin: 0, fontSize: '12px' }}>
              Validates GOV.UK classes and HTML structure
            </p>
          </div>
        )}

        {/* Success state - no issues */}
        {!isValidating && result && !hasIssues && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              backgroundColor: '#00703c',
              color: '#ffffff',
              borderRadius: '4px',
            }}
          >
            <div style={{ fontSize: '32px', marginBottom: '8px' }}>\u2713</div>
            <p style={{ margin: '0 0 8px 0', fontWeight: 700 }}>
              HTML is valid
            </p>
            <p style={{ margin: 0, fontSize: '12px' }}>
              {result.stats.valid_govuk_classes} GOV.UK classes validated
            </p>
          </div>
        )}

        {/* Issues list */}
        {!isValidating && result && hasIssues && (
          <>
            {/* Auto-fix button */}
            <div style={{ marginBottom: '16px' }}>
              <button
                onClick={handleAutoFix}
                disabled={isFixing}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#ffffff',
                  backgroundColor: isFixing ? '#b1b4b6' : '#00703c',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: isFixing ? 'not-allowed' : 'pointer',
                }}
              >
                {isFixing ? 'Fixing...' : 'Auto-Fix Common Issues'}
              </button>

              {fixResult && fixResult.fixCount > 0 && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    backgroundColor: '#00703c',
                    color: '#ffffff',
                    borderRadius: '4px',
                    fontSize: '12px',
                  }}
                >
                  <strong>Applied {fixResult.fixCount} fixes:</strong>
                  <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px' }}>
                    {fixResult.fixesApplied.map((fix, i) => (
                      <li key={i}>{fix}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Stats summary */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  padding: '8px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #b1b4b6',
                  borderRadius: '4px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '20px', fontWeight: 700, color: '#0b0c0c' }}>
                  {result.stats.total_classes}
                </div>
                <div style={{ fontSize: '10px', color: '#505a5f' }}>Total</div>
              </div>
              <div
                style={{
                  padding: '8px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #00703c',
                  borderRadius: '4px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '20px', fontWeight: 700, color: '#00703c' }}>
                  {result.stats.valid_govuk_classes}
                </div>
                <div style={{ fontSize: '10px', color: '#505a5f' }}>Valid</div>
              </div>
              <div
                style={{
                  padding: '8px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #d4351c',
                  borderRadius: '4px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '20px', fontWeight: 700, color: '#d4351c' }}>
                  {result.stats.invalid_govuk_classes}
                </div>
                <div style={{ fontSize: '10px', color: '#505a5f' }}>Invalid</div>
              </div>
            </div>

            {/* Errors */}
            {result.errors.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <h3
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#d4351c',
                  }}
                >
                  Errors ({result.errors.length})
                </h3>
                {result.errors.map((error, index) => (
                  <ErrorItem key={`error-${index}`} error={error} />
                ))}
              </div>
            )}

            {/* Warnings */}
            {result.warnings.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <h3
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#f47738',
                  }}
                >
                  Warnings ({result.warnings.length})
                </h3>
                {result.warnings.map((warning, index) => (
                  <WarningItem key={`warning-${index}`} warning={warning} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

export default ValidationPanel;
