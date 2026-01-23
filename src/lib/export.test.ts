import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadProjectFromFile, copyHtmlToClipboard, copyAllPagesHtml } from './export';
import type { Project } from '../types/project';

// Mock file-saver
vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

// Mock JSZip
vi.mock('jszip', () => {
  const mockFile = vi.fn();
  const mockFolder = vi.fn(() => ({ file: mockFile }));
  const mockGenerateAsync = vi.fn(() => Promise.resolve(new Blob(['test'])));

  return {
    default: vi.fn(() => ({
      file: mockFile,
      folder: mockFolder,
      generateAsync: mockGenerateAsync,
    })),
  };
});

describe('Export Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('loadProjectFromFile', () => {
    it('should load a valid project file', async () => {
      const projectData: Project = {
        id: 'test-id',
        name: 'Test Project',
        pages: {
          'page-1': {
            id: 'page-1',
            name: 'Home',
            path: '/',
            html: '<h1>Hello</h1>',
            links: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
        startPageId: 'page-1',
        activePageId: 'page-1',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      };

      const projectFile = {
        version: 1,
        exportedAt: Date.now(),
        project: projectData,
      };

      const file = new File(
        [JSON.stringify(projectFile)],
        'test.govuk-project.json',
        { type: 'application/json' }
      );

      const result = await loadProjectFromFile(file);

      expect(result).toEqual(projectData);
      expect(result.name).toBe('Test Project');
      expect(result.pages['page-1'].name).toBe('Home');
    });

    it('should reject invalid JSON', async () => {
      const file = new File(['not valid json'], 'invalid.json', {
        type: 'application/json',
      });

      await expect(loadProjectFromFile(file)).rejects.toThrow(
        'Invalid project file format'
      );
    });
  });

  describe('copyHtmlToClipboard', () => {
    it('should copy HTML to clipboard', async () => {
      const html = '<div class="govuk-body">Test content</div>';

      const result = await copyHtmlToClipboard(html);

      expect(result).toBe(true);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(html);
    });

    it('should return false on clipboard error', async () => {
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(
        new Error('Clipboard error')
      );

      const result = await copyHtmlToClipboard('<p>Test</p>');

      expect(result).toBe(false);
    });
  });

  describe('copyAllPagesHtml', () => {
    it('should combine all pages HTML with comments', async () => {
      const project: Project = {
        id: 'test-id',
        name: 'Test Project',
        pages: {
          'page-1': {
            id: 'page-1',
            name: 'Home',
            path: '/',
            html: '<h1>Home Page</h1>',
            links: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          'page-2': {
            id: 'page-2',
            name: 'About',
            path: '/about',
            html: '<h1>About Page</h1>',
            links: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
        startPageId: 'page-1',
        activePageId: 'page-1',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      };

      const result = await copyAllPagesHtml(project);

      expect(result).toBe(true);
      expect(navigator.clipboard.writeText).toHaveBeenCalled();

      // Check that the combined HTML contains both pages
      const calledWith = vi.mocked(navigator.clipboard.writeText).mock
        .calls[0][0];
      expect(calledWith).toContain('<!-- Page: Home');
      expect(calledWith).toContain('<h1>Home Page</h1>');
      expect(calledWith).toContain('<!-- Page: About');
      expect(calledWith).toContain('<h1>About Page</h1>');
    });
  });
});
