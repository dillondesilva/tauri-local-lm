/**
 * useValidation Hook
 *
 * Provides HTML validation functionality using the Tauri backend.
 * Validates GOV.UK class usage and HTML structure.
 * Includes auto-fix capabilities for common issues.
 */

import { useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';

/**
 * Validation error from the backend
 */
export interface ValidationError {
  error_type: string;
  message: string;
  class_name: string | null;
  suggestion: string | null;
}

/**
 * Validation warning from the backend
 */
export interface ValidationWarning {
  warning_type: string;
  message: string;
  class_name: string | null;
}

/**
 * Validation statistics
 */
export interface ValidationStats {
  total_classes: number;
  govuk_classes: number;
  valid_govuk_classes: number;
  invalid_govuk_classes: number;
  non_govuk_classes: number;
}

/**
 * Complete validation result from backend
 */
export interface ValidationResult {
  is_valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: ValidationStats;
}

/**
 * Auto-fix result
 */
export interface AutoFixResult {
  html: string;
  fixesApplied: string[];
  fixCount: number;
}

/**
 * Validation state
 */
export interface ValidationState {
  result: ValidationResult | null;
  isValidating: boolean;
  error: string | null;
  lastValidated: number | null;
}

const initialState: ValidationState = {
  result: null,
  isValidating: false,
  error: null,
  lastValidated: null,
};

const emptyResult: ValidationResult = {
  is_valid: true,
  errors: [],
  warnings: [],
  stats: {
    total_classes: 0,
    govuk_classes: 0,
    valid_govuk_classes: 0,
    invalid_govuk_classes: 0,
    non_govuk_classes: 0,
  },
};

export interface UseValidationReturn {
  /** Current validation state */
  state: ValidationState;
  /** Validate HTML content */
  validate: (html: string) => Promise<ValidationResult>;
  /** Auto-fix common HTML issues */
  autoFix: (html: string) => Promise<AutoFixResult>;
  /** Validate and auto-fix in one step */
  validateAndFix: (html: string) => Promise<{ validation: ValidationResult; fixed: AutoFixResult }>;
  /** Clear validation state */
  clear: () => void;
  /** Check if a specific class is valid */
  isClassValid: (className: string) => Promise<boolean>;
  /** Number of errors */
  errorCount: number;
  /** Number of warnings */
  warningCount: number;
  /** Whether HTML is valid */
  isValid: boolean;
  /** Whether validation has been run */
  hasValidated: boolean;
}

/**
 * Auto-fix common HTML issues
 */
function applyAutoFixes(html: string): AutoFixResult {
  const fixesApplied: string[] = [];
  let fixedHtml = html;

  // Fix 1: Remove extra whitespace in class attributes
  const whitespaceClassRegex = /class\s*=\s*["']\s+([^"']+)\s+["']/g;
  if (whitespaceClassRegex.test(fixedHtml)) {
    fixedHtml = fixedHtml.replace(/class\s*=\s*["']\s+([^"']+)\s+["']/g, 'class="$1"');
    fixesApplied.push('Removed extra whitespace in class attributes');
  }

  // Fix 2: Normalize multiple spaces in class names
  const multiSpaceRegex = /class\s*=\s*["']([^"']*\s{2,}[^"']*)["']/g;
  if (multiSpaceRegex.test(fixedHtml)) {
    fixedHtml = fixedHtml.replace(multiSpaceRegex, (_match, classes) => {
      return `class="${classes.replace(/\s+/g, ' ').trim()}"`;
    });
    fixesApplied.push('Normalized spaces in class names');
  }

  // Fix 3: Add type="button" to buttons without type (that aren't submit)
  const buttonWithoutType = /<button(?![^>]*type=)([^>]*)>/gi;
  if (buttonWithoutType.test(fixedHtml)) {
    fixedHtml = fixedHtml.replace(/<button(?![^>]*type=)([^>]*)>/gi, '<button type="button"$1>');
    fixesApplied.push('Added type="button" to buttons without type attribute');
  }

  // Fix 4: Ensure self-closing tags are properly formatted
  const selfClosingTags = ['br', 'hr', 'img', 'input', 'meta', 'link'];
  for (const tag of selfClosingTags) {
    const tagRegex = new RegExp(`<${tag}([^>]*[^/])>`, 'gi');
    if (tagRegex.test(fixedHtml)) {
      fixedHtml = fixedHtml.replace(tagRegex, `<${tag}$1 />`);
      fixesApplied.push(`Fixed self-closing <${tag}> tags`);
    }
  }

  // Fix 5: Common GOV.UK class typos
  const classTypos: Record<string, string> = {
    'govuk-buton': 'govuk-button',
    'govuk-botton': 'govuk-button',
    'govuk-buttn': 'govuk-button',
    'govuk-lable': 'govuk-label',
    'govuk-labal': 'govuk-label',
    'govuk-inpt': 'govuk-input',
    'govuk-imput': 'govuk-input',
    'govuk-pannell': 'govuk-panel',
    'govuk-pannel': 'govuk-panel',
    'govuk-fieldst': 'govuk-fieldset',
    'govuk-fieldste': 'govuk-fieldset',
    'govuk-summery': 'govuk-summary-list',
    'govuk-sumary': 'govuk-summary-list',
    'govuk-warninig': 'govuk-warning-text',
    'govuk-warnng': 'govuk-warning-text',
    'govuk-errror': 'govuk-error-message',
    'govuk-eror': 'govuk-error-message',
    'govuk-breadcrums': 'govuk-breadcrumbs',
    'govuk-breadcumbs': 'govuk-breadcrumbs',
    'govuk-accodion': 'govuk-accordion',
    'govuk-accordian': 'govuk-accordion',
    'govuk-chackbox': 'govuk-checkboxes',
    'govuk-checkbox': 'govuk-checkboxes',
    'govuk-raido': 'govuk-radios',
    'govuk-raidio': 'govuk-radios',
    'govuk-tabel': 'govuk-table',
    'govuk-tabble': 'govuk-table',
  };

  for (const [typo, correction] of Object.entries(classTypos)) {
    const typoRegex = new RegExp(`\\b${typo}\\b`, 'gi');
    if (typoRegex.test(fixedHtml)) {
      fixedHtml = fixedHtml.replace(typoRegex, correction);
      fixesApplied.push(`Fixed typo: ${typo} → ${correction}`);
    }
  }

  // Fix 6: Remove duplicate classes
  const classAttrRegex = /class\s*=\s*["']([^"']+)["']/g;
  let match;
  const seenMatches = new Map<string, string>();

  while ((match = classAttrRegex.exec(fixedHtml)) !== null) {
    const fullMatch = match[0];
    const classes = match[1].split(/\s+/).filter(Boolean);
    const uniqueClasses = [...new Set(classes)];

    if (classes.length !== uniqueClasses.length) {
      seenMatches.set(fullMatch, `class="${uniqueClasses.join(' ')}"`);
    }
  }

  for (const [original, fixed] of seenMatches) {
    fixedHtml = fixedHtml.replace(original, fixed);
    fixesApplied.push('Removed duplicate classes');
  }

  // Fix 7: Add missing alt attribute to images
  const imgWithoutAlt = /<img(?![^>]*alt=)([^>]*)>/gi;
  if (imgWithoutAlt.test(fixedHtml)) {
    fixedHtml = fixedHtml.replace(/<img(?![^>]*alt=)([^>]*)>/gi, '<img alt=""$1>');
    fixesApplied.push('Added empty alt attribute to images (needs description)');
  }

  // Fix 8: Ensure form inputs have ids when they have labels
  // This is more complex and would require matching label for= with input id

  return {
    html: fixedHtml,
    fixesApplied: [...new Set(fixesApplied)], // Remove duplicate fix messages
    fixCount: fixesApplied.length,
  };
}

export function useValidation(): UseValidationReturn {
  const [state, setState] = useState<ValidationState>(initialState);

  /**
   * Validate HTML content
   */
  const validate = useCallback(async (html: string): Promise<ValidationResult> => {
    if (!html.trim()) {
      setState({
        result: emptyResult,
        isValidating: false,
        error: null,
        lastValidated: Date.now(),
      });
      return emptyResult;
    }

    setState(prev => ({ ...prev, isValidating: true, error: null }));

    try {
      const result = await invoke<ValidationResult>('validate_html', { html });

      setState({
        result,
        isValidating: false,
        error: null,
        lastValidated: Date.now(),
      });

      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Validation failed';
      setState(prev => ({
        ...prev,
        isValidating: false,
        error: errorMsg,
      }));
      throw new Error(errorMsg);
    }
  }, []);

  /**
   * Auto-fix common HTML issues
   */
  const autoFix = useCallback(async (html: string): Promise<AutoFixResult> => {
    return applyAutoFixes(html);
  }, []);

  /**
   * Validate and auto-fix in one step
   */
  const validateAndFix = useCallback(async (html: string): Promise<{
    validation: ValidationResult;
    fixed: AutoFixResult;
  }> => {
    // First apply auto-fixes
    const fixed = applyAutoFixes(html);

    // Then validate the fixed HTML
    const validation = await validate(fixed.html);

    return { validation, fixed };
  }, [validate]);

  /**
   * Clear validation state
   */
  const clear = useCallback(() => {
    setState(initialState);
  }, []);

  /**
   * Check if a specific class is valid
   */
  const isClassValid = useCallback(async (className: string): Promise<boolean> => {
    try {
      return await invoke<boolean>('is_valid_govuk_class', { class: className });
    } catch {
      return false;
    }
  }, []);

  // Computed values
  const errorCount = state.result?.errors.length ?? 0;
  const warningCount = state.result?.warnings.length ?? 0;
  const isValid = state.result?.is_valid ?? true;
  const hasValidated = state.lastValidated !== null;

  return {
    state,
    validate,
    autoFix,
    validateAndFix,
    clear,
    isClassValid,
    errorCount,
    warningCount,
    isValid,
    hasValidated,
  };
}

export default useValidation;
