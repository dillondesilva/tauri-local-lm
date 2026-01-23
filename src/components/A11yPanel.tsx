/**
 * A11yPanel Component
 *
 * Displays accessibility issues found by axe-core testing.
 * Shows issues grouped by severity with expandable details.
 */

import { useState } from 'react';
import type { A11yResults, A11yIssue, A11ySeverity } from '../hooks/useAccessibility';

export interface A11yPanelProps {
  /** Accessibility test results */
  results: A11yResults;
  /** Callback to run accessibility test */
  onRunTest: () => void;
  /** Callback when an issue is clicked (for highlighting in preview) */
  onIssueClick?: (issue: A11yIssue) => void;
  /** Whether the panel is collapsed */
  collapsed?: boolean;
  /** Callback to toggle collapsed state */
  onToggleCollapse?: () => void;
}

/**
 * Severity color mapping
 */
const SEVERITY_COLORS: Record<A11ySeverity, { bg: string; text: string; border: string }> = {
  critical: { bg: '#d4351c', text: '#ffffff', border: '#d4351c' },
  serious: { bg: '#f47738', text: '#0b0c0c', border: '#f47738' },
  moderate: { bg: '#ffdd00', text: '#0b0c0c', border: '#ffdd00' },
  minor: { bg: '#b1b4b6', text: '#0b0c0c', border: '#b1b4b6' },
};

/**
 * Severity labels
 */
const SEVERITY_LABELS: Record<A11ySeverity, string> = {
  critical: 'Critical',
  serious: 'Serious',
  moderate: 'Moderate',
  minor: 'Minor',
};

interface IssueItemProps {
  issue: A11yIssue;
  onClick?: () => void;
}

function IssueItem({ issue, onClick }: IssueItemProps) {
  const [expanded, setExpanded] = useState(false);
  const colors = SEVERITY_COLORS[issue.severity];

  return (
    <div
      style={{
        marginBottom: '8px',
        backgroundColor: '#ffffff',
        border: `1px solid ${colors.border}`,
        borderRadius: '4px',
        overflow: 'hidden',
      }}
    >
      {/* Issue Header */}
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
        {/* Severity Badge */}
        <span
          style={{
            padding: '2px 6px',
            fontSize: '11px',
            fontWeight: 700,
            backgroundColor: colors.bg,
            color: colors.text,
            borderRadius: '2px',
            textTransform: 'uppercase',
          }}
        >
          {SEVERITY_LABELS[issue.severity]}
        </span>

        {/* Issue Description */}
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
          {issue.help}
        </span>

        {/* Expand/Collapse Icon */}
        <span style={{ fontSize: '12px', color: '#505a5f' }}>
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </button>

      {/* Expanded Details */}
      {expanded && (
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid #b1b4b6',
            backgroundColor: '#f3f2f1',
          }}
        >
          <p
            style={{
              margin: '0 0 12px 0',
              fontSize: '14px',
              color: '#0b0c0c',
            }}
          >
            {issue.description}
          </p>

          {/* Affected HTML */}
          <div style={{ marginBottom: '12px' }}>
            <strong style={{ fontSize: '12px', color: '#505a5f' }}>
              Affected element:
            </strong>
            <pre
              style={{
                margin: '4px 0 0 0',
                padding: '8px',
                backgroundColor: '#ffffff',
                border: '1px solid #b1b4b6',
                borderRadius: '4px',
                fontSize: '12px',
                fontFamily: 'monospace',
                overflow: 'auto',
                maxHeight: '100px',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
              }}
            >
              {issue.html}
            </pre>
          </div>

          {/* Selector */}
          <div style={{ marginBottom: '12px' }}>
            <strong style={{ fontSize: '12px', color: '#505a5f' }}>
              Selector:
            </strong>
            <code
              style={{
                display: 'block',
                margin: '4px 0 0 0',
                padding: '4px 8px',
                backgroundColor: '#ffffff',
                border: '1px solid #b1b4b6',
                borderRadius: '4px',
                fontSize: '12px',
                fontFamily: 'monospace',
              }}
            >
              {issue.selector}
            </code>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {onClick && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClick();
                }}
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#ffffff',
                  backgroundColor: '#1d70b8',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                Highlight in preview
              </button>
            )}

            <a
              href={issue.helpUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: '#1d70b8',
                backgroundColor: '#ffffff',
                border: '1px solid #1d70b8',
                borderRadius: '4px',
                textDecoration: 'none',
              }}
            >
              Learn more
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export function A11yPanel({
  results,
  onRunTest,
  onIssueClick,
  collapsed = false,
  onToggleCollapse,
}: A11yPanelProps) {
  // Group issues by severity
  const issuesBySeverity = {
    critical: results.issues.filter((i) => i.severity === 'critical'),
    serious: results.issues.filter((i) => i.severity === 'serious'),
    moderate: results.issues.filter((i) => i.severity === 'moderate'),
    minor: results.issues.filter((i) => i.severity === 'minor'),
  };

  const hasIssues = results.issues.length > 0;
  const hasCritical = issuesBySeverity.critical.length > 0;
  const hasSerious = issuesBySeverity.serious.length > 0;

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
            backgroundColor: hasIssues
              ? hasCritical
                ? '#d4351c'
                : hasSerious
                ? '#f47738'
                : '#00703c'
              : '#00703c',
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
          title={`Accessibility: ${results.issues.length} issues`}
        >
          {results.issues.length || '\u2713'}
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
          A11y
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
            Accessibility
          </h2>

          {/* Status indicator */}
          {!results.isRunning && results.timestamp > 0 && (
            <span
              style={{
                padding: '2px 6px',
                fontSize: '11px',
                fontWeight: 700,
                backgroundColor: hasIssues
                  ? hasCritical
                    ? '#d4351c'
                    : hasSerious
                    ? '#f47738'
                    : '#ffdd00'
                  : '#00703c',
                color: hasIssues && !hasCritical && !hasSerious ? '#0b0c0c' : '#ffffff',
                borderRadius: '2px',
              }}
            >
              {results.issues.length} {results.issues.length === 1 ? 'issue' : 'issues'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={onRunTest}
            disabled={results.isRunning}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor: results.isRunning ? '#b1b4b6' : '#00703c',
              border: 'none',
              borderRadius: '4px',
              cursor: results.isRunning ? 'not-allowed' : 'pointer',
            }}
          >
            {results.isRunning ? 'Testing...' : 'Test'}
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
        {/* Loading state */}
        {results.isRunning && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              color: '#505a5f',
            }}
          >
            Running accessibility tests...
          </div>
        )}

        {/* Error state */}
        {results.error && (
          <div
            style={{
              padding: '12px',
              backgroundColor: '#d4351c',
              color: '#ffffff',
              borderRadius: '4px',
              marginBottom: '12px',
            }}
          >
            {results.error}
          </div>
        )}

        {/* No results yet */}
        {!results.isRunning && results.timestamp === 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              color: '#505a5f',
            }}
          >
            <p style={{ margin: '0 0 12px 0' }}>
              Click "Test" to check accessibility
            </p>
            <p style={{ margin: 0, fontSize: '12px' }}>
              Tests against WCAG 2.1 AA standards
            </p>
          </div>
        )}

        {/* Success state - no issues */}
        {!results.isRunning && results.timestamp > 0 && !hasIssues && (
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
              No accessibility issues found
            </p>
            <p style={{ margin: 0, fontSize: '12px' }}>
              {results.passes} checks passed
            </p>
          </div>
        )}

        {/* Issues list */}
        {!results.isRunning && hasIssues && (
          <>
            {/* Summary */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '16px',
                flexWrap: 'wrap',
              }}
            >
              {(['critical', 'serious', 'moderate', 'minor'] as A11ySeverity[]).map(
                (severity) => {
                  const count = issuesBySeverity[severity].length;
                  if (count === 0) return null;

                  const colors = SEVERITY_COLORS[severity];
                  return (
                    <span
                      key={severity}
                      style={{
                        padding: '4px 8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        backgroundColor: colors.bg,
                        color: colors.text,
                        borderRadius: '4px',
                      }}
                    >
                      {count} {SEVERITY_LABELS[severity]}
                    </span>
                  );
                }
              )}
            </div>

            {/* Issues grouped by severity */}
            {(['critical', 'serious', 'moderate', 'minor'] as A11ySeverity[]).map(
              (severity) => {
                const issues = issuesBySeverity[severity];
                if (issues.length === 0) return null;

                return (
                  <div key={severity} style={{ marginBottom: '16px' }}>
                    <h3
                      style={{
                        margin: '0 0 8px 0',
                        fontSize: '14px',
                        fontWeight: 700,
                        color: '#0b0c0c',
                      }}
                    >
                      {SEVERITY_LABELS[severity]} ({issues.length})
                    </h3>

                    {issues.map((issue, index) => (
                      <IssueItem
                        key={`${issue.id}-${index}`}
                        issue={issue}
                        onClick={onIssueClick ? () => onIssueClick(issue) : undefined}
                      />
                    ))}
                  </div>
                );
              }
            )}

            {/* Incomplete checks note */}
            {results.incomplete > 0 && (
              <div
                style={{
                  padding: '8px 12px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #b1b4b6',
                  borderRadius: '4px',
                  fontSize: '12px',
                  color: '#505a5f',
                }}
              >
                {results.incomplete} items need manual review
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      {results.timestamp > 0 && (
        <div
          style={{
            padding: '8px 12px',
            borderTop: '1px solid #b1b4b6',
            fontSize: '11px',
            color: '#505a5f',
            backgroundColor: '#ffffff',
          }}
        >
          Last tested: {new Date(results.timestamp).toLocaleTimeString()}
        </div>
      )}
    </aside>
  );
}

export default A11yPanel;
