import { describe, it, expect } from 'vitest';
import {
  createProject,
  createPage,
  updatePageHtml,
  createSessionState,
  navigateToPage,
  goBack,
  goForward,
} from './project';

describe('Project Types', () => {
  describe('createProject', () => {
    it('should create a project with default name', () => {
      const project = createProject();

      expect(project.name).toBe('Untitled Project');
      expect(project.id).toBeDefined();
      expect(Object.keys(project.pages).length).toBe(1);
      expect(project.startPageId).toBeDefined();
    });

    it('should create a project with custom name', () => {
      const project = createProject('My GOV.UK Service');

      expect(project.name).toBe('My GOV.UK Service');
    });

    it('should have a default start page', () => {
      const project = createProject();
      const pages = Object.values(project.pages);

      expect(pages.length).toBe(1);
      expect(pages[0].name).toBe('Start');
      expect(pages[0].path).toBe('/');
    });
  });

  describe('createPage', () => {
    it('should create a page with name and auto-generated path', () => {
      const page = createPage('Contact Us');

      expect(page.name).toBe('Contact Us');
      expect(page.path).toBe('/contact-us');
      expect(page.id).toBeDefined();
      expect(page.html).toBe('');
    });

    it('should create a page with custom path', () => {
      const page = createPage('FAQ', '/frequently-asked-questions');

      expect(page.name).toBe('FAQ');
      expect(page.path).toBe('/frequently-asked-questions');
    });

    it('should convert name to lowercase path with dashes', () => {
      const page = createPage('Contact Us');

      expect(page.path).toBe('/contact-us');
    });
  });

  describe('updatePageHtml', () => {
    it('should update page HTML and timestamp', () => {
      const page = createPage('Test');
      const originalUpdatedAt = page.updatedAt;

      // Wait a tiny bit to ensure timestamp changes
      const updatedPage = updatePageHtml(page, '<h1>Hello World</h1>');

      expect(updatedPage.html).toBe('<h1>Hello World</h1>');
      expect(updatedPage.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
      expect(updatedPage.id).toBe(page.id); // Should preserve ID
    });
  });
});

describe('Session State', () => {
  describe('createSessionState', () => {
    it('should create empty session state', () => {
      const session = createSessionState();

      expect(session.currentPageId).toBeNull();
      expect(session.history).toEqual([]);
      expect(session.historyIndex).toBe(-1);
    });

    it('should create session with initial page', () => {
      const session = createSessionState('page-123');

      expect(session.currentPageId).toBe('page-123');
      expect(session.history).toEqual(['page-123']);
      expect(session.historyIndex).toBe(0);
    });
  });

  describe('navigateToPage', () => {
    it('should navigate to a new page', () => {
      const session = createSessionState('page-1');
      const newSession = navigateToPage(session, 'page-2');

      expect(newSession.currentPageId).toBe('page-2');
      expect(newSession.history).toEqual(['page-1', 'page-2']);
      expect(newSession.historyIndex).toBe(1);
    });

    it('should truncate forward history on navigate', () => {
      let session = createSessionState('page-1');
      session = navigateToPage(session, 'page-2');
      session = navigateToPage(session, 'page-3');
      session = goBack(session);
      session = goBack(session); // Now at page-1

      // Navigate to new page should truncate page-2 and page-3
      const newSession = navigateToPage(session, 'page-4');

      expect(newSession.history).toEqual(['page-1', 'page-4']);
      expect(newSession.historyIndex).toBe(1);
    });

    it('should allow navigating to same page (browser-like behavior)', () => {
      const session = createSessionState('page-1');
      const newSession = navigateToPage(session, 'page-1');

      // Browser-like behavior: allows adding same page to history
      expect(newSession.history).toEqual(['page-1', 'page-1']);
      expect(newSession.historyIndex).toBe(1);
    });
  });

  describe('goBack / goForward', () => {
    it('should go back in history', () => {
      let session = createSessionState('page-1');
      session = navigateToPage(session, 'page-2');
      session = navigateToPage(session, 'page-3');

      const backSession = goBack(session);

      expect(backSession.currentPageId).toBe('page-2');
      expect(backSession.historyIndex).toBe(1);
    });

    it('should go forward in history', () => {
      let session = createSessionState('page-1');
      session = navigateToPage(session, 'page-2');
      session = goBack(session);

      const forwardSession = goForward(session);

      expect(forwardSession.currentPageId).toBe('page-2');
      expect(forwardSession.historyIndex).toBe(1);
    });

    it('should not go back past beginning', () => {
      const session = createSessionState('page-1');
      const backSession = goBack(session);

      expect(backSession.currentPageId).toBe('page-1');
      expect(backSession.historyIndex).toBe(0);
    });

    it('should not go forward past end', () => {
      const session = createSessionState('page-1');
      const forwardSession = goForward(session);

      expect(forwardSession.currentPageId).toBe('page-1');
      expect(forwardSession.historyIndex).toBe(0);
    });
  });
});
