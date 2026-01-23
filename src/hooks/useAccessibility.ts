/**
 * useAccessibility Hook
 *
 * Runs axe-core accessibility testing against HTML content.
 * Provides issue reporting with severity levels and element targeting.
 */

import { useState, useCallback, useRef } from 'react';
import axe, { type Result, type NodeResult } from 'axe-core';

/**
 * Severity level for accessibility issues
 */
export type A11ySeverity = 'critical' | 'serious' | 'moderate' | 'minor';

/**
 * Single accessibility issue
 */
export interface A11yIssue {
  /** Unique ID for this issue type */
  id: string;
  /** Human-readable description */
  description: string;
  /** Help text explaining how to fix */
  help: string;
  /** URL to detailed help documentation */
  helpUrl: string;
  /** Severity level */
  severity: A11ySeverity;
  /** HTML of the affected element */
  html: string;
  /** CSS selector path to the element */
  selector: string;
  /** Impact text from axe-core */
  impact: string;
  /** Tags/categories for this issue */
  tags: string[];
}

/**
 * Accessibility test results
 */
export interface A11yResults {
  /** Issues found (violations) */
  issues: A11yIssue[];
  /** Number of elements that passed */
  passes: number;
  /** Number of incomplete checks (needs manual review) */
  incomplete: number;
  /** Timestamp when test was run */
  timestamp: number;
  /** Whether the test is currently running */
  isRunning: boolean;
  /** Error message if test failed */
  error?: string;
}

/**
 * Map axe-core impact to our severity levels
 */
function mapImpactToSeverity(impact: string | null | undefined): A11ySeverity {
  switch (impact) {
    case 'critical':
      return 'critical';
    case 'serious':
      return 'serious';
    case 'moderate':
      return 'moderate';
    case 'minor':
    default:
      return 'minor';
  }
}

/**
 * Convert axe-core Result to our A11yIssue format
 */
function convertResult(result: Result): A11yIssue[] {
  return result.nodes.map((node: NodeResult) => ({
    id: result.id,
    description: result.description,
    help: result.help,
    helpUrl: result.helpUrl,
    severity: mapImpactToSeverity(result.impact),
    html: node.html,
    selector: node.target.join(' '),
    impact: result.impact || 'unknown',
    tags: result.tags,
  }));
}

/**
 * Initial empty results
 */
const initialResults: A11yResults = {
  issues: [],
  passes: 0,
  incomplete: 0,
  timestamp: 0,
  isRunning: false,
};

export interface UseAccessibilityReturn {
  /** Current test results */
  results: A11yResults;
  /** Run accessibility test on HTML content */
  runTest: (html: string) => Promise<void>;
  /** Clear current results */
  clearResults: () => void;
  /** Get issues by severity */
  getIssuesBySeverity: (severity: A11ySeverity) => A11yIssue[];
  /** Count of critical issues */
  criticalCount: number;
  /** Count of serious issues */
  seriousCount: number;
  /** Total issue count */
  totalCount: number;
  /** Whether there are any critical or serious issues */
  hasBlockingIssues: boolean;
}

export function useAccessibility(): UseAccessibilityReturn {
  const [results, setResults] = useState<A11yResults>(initialResults);
  const testContainerRef = useRef<HTMLDivElement | null>(null);

  /**
   * Run accessibility test on HTML content
   */
  const runTest = useCallback(async (html: string) => {
    if (!html.trim()) {
      setResults({
        ...initialResults,
        timestamp: Date.now(),
      });
      return;
    }

    setResults((prev) => ({
      ...prev,
      isRunning: true,
      error: undefined,
    }));

    try {
      // Create a temporary container for testing
      if (!testContainerRef.current) {
        testContainerRef.current = document.createElement('div');
        testContainerRef.current.id = 'a11y-test-container';
        testContainerRef.current.style.cssText = `
          position: absolute;
          left: -9999px;
          top: -9999px;
          width: 1px;
          height: 1px;
          overflow: hidden;
        `;
        document.body.appendChild(testContainerRef.current);
      }

      // Set the HTML content
      testContainerRef.current.innerHTML = html;

      // Configure axe-core
      const config: axe.RunOptions = {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'],
        },
        resultTypes: ['violations', 'passes', 'incomplete'],
      };

      // Run axe-core
      const axeResults = await axe.run(testContainerRef.current, config);

      // Convert results
      const issues: A11yIssue[] = [];
      for (const violation of axeResults.violations) {
        issues.push(...convertResult(violation));
      }

      // Sort by severity (critical first)
      const severityOrder: Record<A11ySeverity, number> = {
        critical: 0,
        serious: 1,
        moderate: 2,
        minor: 3,
      };
      issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

      setResults({
        issues,
        passes: axeResults.passes.length,
        incomplete: axeResults.incomplete.length,
        timestamp: Date.now(),
        isRunning: false,
      });
    } catch (error) {
      setResults((prev) => ({
        ...prev,
        isRunning: false,
        error: error instanceof Error ? error.message : 'Accessibility test failed',
      }));
    }
  }, []);

  /**
   * Clear current results
   */
  const clearResults = useCallback(() => {
    setResults(initialResults);
  }, []);

  /**
   * Get issues filtered by severity
   */
  const getIssuesBySeverity = useCallback(
    (severity: A11ySeverity): A11yIssue[] => {
      return results.issues.filter((issue) => issue.severity === severity);
    },
    [results.issues]
  );

  // Computed values
  const criticalCount = results.issues.filter((i) => i.severity === 'critical').length;
  const seriousCount = results.issues.filter((i) => i.severity === 'serious').length;
  const totalCount = results.issues.length;
  const hasBlockingIssues = criticalCount > 0 || seriousCount > 0;

  return {
    results,
    runTest,
    clearResults,
    getIssuesBySeverity,
    criticalCount,
    seriousCount,
    totalCount,
    hasBlockingIssues,
  };
}

export default useAccessibility;
