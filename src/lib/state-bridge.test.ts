import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  saveProject,
  loadProject,
  clearProject,
  saveSession,
  loadSession,
  clearSession,
  initializeProject,
  addPage,
  updatePage,
  deletePage,
  renamePage,
  setActivePage,
  setStartPage,
  findPageByPath,
  pathExists,
  exportProjectJson,
  importProjectJson,
} from './state-bridge';
import { createProject, createPage, createSessionState } from '../types/project';
import type { Project, Page } from '../types/project';

describe('State Bridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear the mock storage
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  describe('Project Persistence', () => {
    it('should save and load a project', () => {
      const project = createProject('Test Project');

      saveProject(project);
      const loaded = loadProject();

      expect(loaded).not.toBeNull();
      expect(loaded?.name).toBe('Test Project');
      expect(loaded?.id).toBe(project.id);
    });

    it('should return null when no project exists', () => {
      const loaded = loadProject();
      expect(loaded).toBeNull();
    });

    it('should return null for invalid JSON', () => {
      localStorage.setItem('govuk-prototyper-project', 'invalid json');
      const loaded = loadProject();
      expect(loaded).toBeNull();
    });

    it('should return null for invalid project structure', () => {
      localStorage.setItem(
        'govuk-prototyper-project',
        JSON.stringify({ invalid: true })
      );
      const loaded = loadProject();
      expect(loaded).toBeNull();
    });

    it('should clear project from storage', () => {
      const project = createProject('Test');
      saveProject(project);
      expect(loadProject()).not.toBeNull();

      clearProject();
      expect(loadProject()).toBeNull();
    });
  });

  describe('Session Persistence', () => {
    it('should save and load a session', () => {
      const session = createSessionState('page-1');

      saveSession(session);
      const loaded = loadSession();

      expect(loaded).not.toBeNull();
      expect(loaded?.currentPageId).toBe('page-1');
    });

    it('should return null when no session exists', () => {
      const loaded = loadSession();
      expect(loaded).toBeNull();
    });

    it('should clear session from storage', () => {
      const session = createSessionState('page-1');
      saveSession(session);
      expect(loadSession()).not.toBeNull();

      clearSession();
      expect(loadSession()).toBeNull();
    });
  });

  describe('Initialize Functions', () => {
    it('should return existing project if available', () => {
      const existing = createProject('Existing');
      saveProject(existing);

      const project = initializeProject('New Name');
      expect(project.name).toBe('Existing');
    });

    it('should create new project if none exists', () => {
      const project = initializeProject('New Project');
      expect(project.name).toBe('New Project');
    });
  });

  describe('Page Operations', () => {
    let project: Project;

    beforeEach(() => {
      project = createProject('Test');
    });

    it('should add a page to the project', () => {
      const newPage = createPage('About', '/about');
      const updated = addPage(project, newPage);

      expect(Object.keys(updated.pages).length).toBe(2);
      expect(updated.pages[newPage.id]).toBeDefined();
      expect(updated.pages[newPage.id].name).toBe('About');
    });

    it('should update an existing page', () => {
      const pageId = Object.keys(project.pages)[0];
      const page = project.pages[pageId];
      const updatedPage: Page = {
        ...page,
        html: '<h1>Updated</h1>',
      };

      const updated = updatePage(project, updatedPage);
      expect(updated.pages[pageId].html).toBe('<h1>Updated</h1>');
    });

    it('should not update a non-existent page', () => {
      const fakePage = createPage('Fake');
      fakePage.id = 'non-existent';

      const updated = updatePage(project, fakePage);
      expect(updated).toBe(project);
    });

    it('should delete a page', () => {
      const newPage = createPage('To Delete');
      project = addPage(project, newPage);
      expect(Object.keys(project.pages).length).toBe(2);

      const updated = deletePage(project, newPage.id);
      expect(Object.keys(updated.pages).length).toBe(1);
      expect(updated.pages[newPage.id]).toBeUndefined();
    });

    it('should update active page when deleting active page', () => {
      const newPage = createPage('New');
      project = addPage(project, newPage);
      project = setActivePage(project, newPage.id);

      const updated = deletePage(project, newPage.id);
      expect(updated.activePageId).not.toBe(newPage.id);
    });

    it('should update start page when deleting start page', () => {
      const startPageId = project.startPageId;
      const newPage = createPage('New');
      project = addPage(project, newPage);

      const updated = deletePage(project, startPageId!);
      expect(updated.startPageId).toBe(newPage.id);
    });

    it('should rename a page and update its path', () => {
      const pageId = Object.keys(project.pages)[0];

      const updated = renamePage(project, pageId, 'New Name');
      expect(updated.pages[pageId].name).toBe('New Name');
      expect(updated.pages[pageId].path).toBe('/new-name');
    });

    it('should not rename a non-existent page', () => {
      const updated = renamePage(project, 'non-existent', 'New Name');
      expect(updated).toBe(project);
    });
  });

  describe('Active and Start Page', () => {
    let project: Project;

    beforeEach(() => {
      project = createProject('Test');
      const newPage = createPage('Second');
      project = addPage(project, newPage);
    });

    it('should set active page', () => {
      const pageIds = Object.keys(project.pages);
      const secondPageId = pageIds[1];

      const updated = setActivePage(project, secondPageId);
      expect(updated.activePageId).toBe(secondPageId);
    });

    it('should not set non-existent page as active', () => {
      const updated = setActivePage(project, 'non-existent');
      expect(updated).toBe(project);
    });

    it('should set start page', () => {
      const pageIds = Object.keys(project.pages);
      const secondPageId = pageIds[1];

      const updated = setStartPage(project, secondPageId);
      expect(updated.startPageId).toBe(secondPageId);
    });

    it('should not set non-existent page as start', () => {
      const updated = setStartPage(project, 'non-existent');
      expect(updated).toBe(project);
    });
  });

  describe('Path Operations', () => {
    let project: Project;

    beforeEach(() => {
      project = createProject('Test');
      const aboutPage = createPage('About', '/about');
      project = addPage(project, aboutPage);
    });

    it('should find page by path', () => {
      const page = findPageByPath(project, '/about');
      expect(page).toBeDefined();
      expect(page?.name).toBe('About');
    });

    it('should return undefined for non-existent path', () => {
      const page = findPageByPath(project, '/non-existent');
      expect(page).toBeUndefined();
    });

    it('should check if path exists', () => {
      expect(pathExists(project, '/about')).toBe(true);
      expect(pathExists(project, '/non-existent')).toBe(false);
    });
  });

  describe('Import/Export', () => {
    it('should export project to JSON', () => {
      const project = createProject('Export Test');
      const json = exportProjectJson(project);

      expect(json).toContain('"name": "Export Test"');
      expect(JSON.parse(json).id).toBe(project.id);
    });

    it('should import project from JSON', () => {
      const original = createProject('Import Test');
      const json = JSON.stringify(original);

      const imported = importProjectJson(json);
      expect(imported).not.toBeNull();
      expect(imported?.name).toBe('Import Test');
    });

    it('should return null for invalid JSON', () => {
      const imported = importProjectJson('invalid');
      expect(imported).toBeNull();
    });

    it('should return null for invalid structure', () => {
      const imported = importProjectJson('{"invalid": true}');
      expect(imported).toBeNull();
    });
  });
});
