import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useValidation, AutoFixResult, ValidationResult } from './useValidation';
import { invoke } from '@tauri-apps/api/core';

// Mock Tauri invoke
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

describe('useValidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const { result } = renderHook(() => useValidation());

      expect(result.current.state.result).toBeNull();
      expect(result.current.state.isValidating).toBe(false);
      expect(result.current.state.error).toBeNull();
      expect(result.current.hasValidated).toBe(false);
      expect(result.current.errorCount).toBe(0);
      expect(result.current.warningCount).toBe(0);
      expect(result.current.isValid).toBe(true);
    });
  });

  describe('validate', () => {
    it('should return empty result for empty HTML', async () => {
      const { result } = renderHook(() => useValidation());

      let validationResult: ValidationResult | undefined;
      await act(async () => {
        validationResult = await result.current.validate('');
      });

      expect(validationResult).toEqual({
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
      });
    });

    it('should call Tauri validate_html command', async () => {
      const mockResult = {
        is_valid: true,
        errors: [],
        warnings: [],
        stats: {
          total_classes: 2,
          govuk_classes: 2,
          valid_govuk_classes: 2,
          invalid_govuk_classes: 0,
          non_govuk_classes: 0,
        },
      };

      vi.mocked(invoke).mockResolvedValueOnce(mockResult);

      const { result } = renderHook(() => useValidation());

      await act(async () => {
        await result.current.validate('<div class="govuk-body">Test</div>');
      });

      expect(invoke).toHaveBeenCalledWith('validate_html', {
        html: '<div class="govuk-body">Test</div>',
      });
      expect(result.current.state.result).toEqual(mockResult);
      expect(result.current.hasValidated).toBe(true);
    });

    it('should throw on validation errors', async () => {
      vi.mocked(invoke).mockRejectedValueOnce(new Error('Validation failed'));

      const { result } = renderHook(() => useValidation());

      await expect(
        result.current.validate('<div>Test</div>')
      ).rejects.toThrow('Validation failed');
    });
  });

  describe('autoFix', () => {
    it('should normalize multiple spaces in class names', async () => {
      const { result } = renderHook(() => useValidation());

      // Test normalizing multiple spaces between class names
      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix('<div class="govuk-body    govuk-heading-l">Test</div>');
      });

      expect(fixResult?.html).toContain('class="govuk-body govuk-heading-l"');
      expect(fixResult?.fixesApplied).toContain('Normalized spaces in class names');
    });

    it('should add type="button" to buttons without type', async () => {
      const { result } = renderHook(() => useValidation());

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix('<button class="govuk-button">Click</button>');
      });

      expect(fixResult?.html).toContain('type="button"');
      expect(fixResult?.fixesApplied).toContain('Added type="button" to buttons without type attribute');
    });

    it('should fix common GOV.UK class typos', async () => {
      const { result } = renderHook(() => useValidation());

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix('<button class="govuk-buton">Click</button>');
      });

      expect(fixResult?.html).toContain('govuk-button');
      expect(fixResult?.fixesApplied.some(f => f.includes('govuk-buton'))).toBe(true);
    });

    it('should remove duplicate classes', async () => {
      const { result } = renderHook(() => useValidation());

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix('<div class="govuk-body govuk-body">Test</div>');
      });

      expect(fixResult?.html).toBe('<div class="govuk-body">Test</div>');
      expect(fixResult?.fixesApplied).toContain('Removed duplicate classes');
    });

    it('should add empty alt to images', async () => {
      const { result } = renderHook(() => useValidation());

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix('<img src="test.png">');
      });

      expect(fixResult?.html).toContain('alt=""');
      expect(fixResult?.fixesApplied).toContain('Added empty alt attribute to images (needs description)');
    });

    it('should fix multiple issues at once', async () => {
      const { result } = renderHook(() => useValidation());

      const badHtml = '<button class="  govuk-buton govuk-buton  "><img src="x.png"></button>';

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix(badHtml);
      });

      expect(fixResult?.fixCount).toBeGreaterThan(1);
      expect(fixResult?.html).toContain('govuk-button');
      expect(fixResult?.html).toContain('type="button"');
    });

    it('should return unchanged HTML when no fixes needed', async () => {
      const { result } = renderHook(() => useValidation());

      const goodHtml = '<button type="button" class="govuk-button">Click</button>';

      let fixResult: AutoFixResult | undefined;
      await act(async () => {
        fixResult = await result.current.autoFix(goodHtml);
      });

      expect(fixResult?.html).toBe(goodHtml);
      expect(fixResult?.fixCount).toBe(0);
    });
  });

  describe('clear', () => {
    it('should clear validation state', async () => {
      const mockResult = {
        is_valid: false,
        errors: [{ error_type: 'test', message: 'Test error', class_name: 'test', suggestion: null }],
        warnings: [],
        stats: {
          total_classes: 1,
          govuk_classes: 1,
          valid_govuk_classes: 0,
          invalid_govuk_classes: 1,
          non_govuk_classes: 0,
        },
      };

      vi.mocked(invoke).mockResolvedValueOnce(mockResult);

      const { result } = renderHook(() => useValidation());

      await act(async () => {
        await result.current.validate('<div class="govuk-invalid">Test</div>');
      });

      expect(result.current.hasValidated).toBe(true);
      expect(result.current.errorCount).toBe(1);

      act(() => {
        result.current.clear();
      });

      expect(result.current.hasValidated).toBe(false);
      expect(result.current.errorCount).toBe(0);
      expect(result.current.state.result).toBeNull();
    });
  });

  describe('isClassValid', () => {
    it('should check if a class is valid', async () => {
      vi.mocked(invoke).mockResolvedValueOnce(true);

      const { result } = renderHook(() => useValidation());

      let isValid;
      await act(async () => {
        isValid = await result.current.isClassValid('govuk-body');
      });

      expect(isValid).toBe(true);
      expect(invoke).toHaveBeenCalledWith('is_valid_govuk_class', { class: 'govuk-body' });
    });

    it('should return false on error', async () => {
      vi.mocked(invoke).mockRejectedValueOnce(new Error('Failed'));

      const { result } = renderHook(() => useValidation());

      let isValid;
      await act(async () => {
        isValid = await result.current.isClassValid('govuk-body');
      });

      expect(isValid).toBe(false);
    });
  });

  describe('computed values', () => {
    it('should compute errorCount and warningCount', async () => {
      const mockResult = {
        is_valid: false,
        errors: [
          { error_type: 'test', message: 'Error 1', class_name: null, suggestion: null },
          { error_type: 'test', message: 'Error 2', class_name: null, suggestion: null },
        ],
        warnings: [
          { warning_type: 'test', message: 'Warning 1', class_name: null },
        ],
        stats: {
          total_classes: 0,
          govuk_classes: 0,
          valid_govuk_classes: 0,
          invalid_govuk_classes: 0,
          non_govuk_classes: 0,
        },
      };

      vi.mocked(invoke).mockResolvedValueOnce(mockResult);

      const { result } = renderHook(() => useValidation());

      await act(async () => {
        await result.current.validate('<div>Test</div>');
      });

      expect(result.current.errorCount).toBe(2);
      expect(result.current.warningCount).toBe(1);
      expect(result.current.isValid).toBe(false);
    });
  });
});
