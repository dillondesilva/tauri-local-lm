/**
 * useProject Hook
 *
 * Manages multi-page project state with localStorage persistence.
 * Handles page creation, selection, updates, navigation, and session state.
 */

import { useState, useCallback, useEffect } from 'react';
import type { Project, Page, SessionState } from '../types/project';
import {
  createProject,
  createPage,
  createSessionState,
  updatePageHtml,
  navigateToPage,
  goBack as sessionGoBack,
  goForward as sessionGoForward,
} from '../types/project';
import {
  saveProject,
  loadProject,
  saveSession,
  loadSession,
  addPage as addPageToProject,
  updatePage as updatePageInProject,
  deletePage as deletePageFromProject,
  renamePage as renamePageInProject,
  setActivePage as setActivePageInProject,
  setStartPage as setStartPageInProject,
  findPageByPath,
} from '../lib/state-bridge';

export interface UseProjectReturn {
  /** The current project state */
  project: Project;
  /** The current session state */
  session: SessionState;
  /** The currently active page */
  activePage: Page | null;
  /** Create a new page */
  createNewPage: (name: string) => Page;
  /** Select a page by ID */
  selectPage: (pageId: string) => void;
  /** Update the HTML content of the active page */
  updateActivePageHtml: (html: string) => void;
  /** Delete a page */
  deletePage: (pageId: string) => void;
  /** Rename a page */
  renamePage: (pageId: string, newName: string) => void;
  /** Set a page as the start page */
  setStartPage: (pageId: string) => void;
  /** Navigate to a path (finds or creates page) */
  navigateToPath: (path: string) => void;
  /** Go back in navigation history */
  goBack: () => void;
  /** Go forward in navigation history */
  goForward: () => void;
  /** Whether back navigation is available */
  canGoBack: boolean;
  /** Whether forward navigation is available */
  canGoForward: boolean;
  /** Create a new project (clears existing) */
  newProject: (name?: string) => void;
  /** Load a project from data */
  loadProject: (project: Project) => void;
  /** Get all pages as an array */
  pages: Page[];
}

export function useProject(): UseProjectReturn {
  // Initialize project from localStorage or create new
  const [project, setProject] = useState<Project>(() => {
    const saved = loadProject();
    return saved || createProject();
  });

  // Initialize session state
  const [session, setSession] = useState<SessionState>(() => {
    const saved = loadSession();
    if (saved) return saved;
    return createSessionState(project.activePageId || project.startPageId || undefined);
  });

  // Get the active page
  const activePage = project.activePageId ? project.pages[project.activePageId] : null;

  // Get pages as array
  const pages = Object.values(project.pages).sort((a, b) => a.createdAt - b.createdAt);

  // Navigation state
  const canGoBack = session.historyIndex > 0;
  const canGoForward = session.historyIndex < session.history.length - 1;

  // Auto-save project changes
  useEffect(() => {
    saveProject(project);
  }, [project]);

  // Auto-save session changes
  useEffect(() => {
    saveSession(session);
  }, [session]);

  /**
   * Create a new page
   */
  const createNewPage = useCallback((name: string): Page => {
    const page = createPage(name);

    setProject((prev) => addPageToProject(prev, page));

    // Navigate to the new page
    setProject((prev) => setActivePageInProject(prev, page.id));
    setSession((prev) => navigateToPage(prev, page.id));

    return page;
  }, []);

  /**
   * Select a page by ID
   */
  const selectPage = useCallback((pageId: string) => {
    if (!project.pages[pageId]) return;

    setProject((prev) => setActivePageInProject(prev, pageId));
    setSession((prev) => navigateToPage(prev, pageId));
  }, [project.pages]);

  /**
   * Update the HTML content of the active page
   */
  const updateActivePageHtml = useCallback((html: string) => {
    if (!project.activePageId) return;

    const page = project.pages[project.activePageId];
    if (!page) return;

    const updatedPage = updatePageHtml(page, html);
    setProject((prev) => updatePageInProject(prev, updatedPage));
  }, [project.activePageId, project.pages]);

  /**
   * Delete a page
   */
  const deletePage = useCallback((pageId: string) => {
    // Don't delete if it's the only page
    if (Object.keys(project.pages).length <= 1) return;

    setProject((prev) => deletePageFromProject(prev, pageId));
  }, [project.pages]);

  /**
   * Rename a page
   */
  const renamePage = useCallback((pageId: string, newName: string) => {
    setProject((prev) => renamePageInProject(prev, pageId, newName));
  }, []);

  /**
   * Set a page as the start page
   */
  const setStartPage = useCallback((pageId: string) => {
    setProject((prev) => setStartPageInProject(prev, pageId));
  }, []);

  /**
   * Navigate to a path
   * If the path exists, navigate to that page
   * If not, create a new page with that path
   */
  const navigateToPath = useCallback((path: string) => {
    // Check if a page with this path exists
    const existingPage = findPageByPath(project, path);

    if (existingPage) {
      selectPage(existingPage.id);
    } else {
      // Create a new page with the path as the name
      const name = path
        .replace(/^\//, '') // Remove leading slash
        .replace(/-/g, ' ') // Replace dashes with spaces
        .replace(/\b\w/g, (c) => c.toUpperCase()) // Title case
        || 'New Page';

      const page = createPage(name, path);
      setProject((prev) => addPageToProject(prev, page));
      setProject((prev) => setActivePageInProject(prev, page.id));
      setSession((prev) => navigateToPage(prev, page.id));
    }
  }, [project, selectPage]);

  /**
   * Go back in navigation history
   */
  const goBack = useCallback(() => {
    setSession((prev) => {
      const newSession = sessionGoBack(prev);
      if (newSession.currentPageId) {
        setProject((proj) => setActivePageInProject(proj, newSession.currentPageId!));
      }
      return newSession;
    });
  }, []);

  /**
   * Go forward in navigation history
   */
  const goForward = useCallback(() => {
    setSession((prev) => {
      const newSession = sessionGoForward(prev);
      if (newSession.currentPageId) {
        setProject((proj) => setActivePageInProject(proj, newSession.currentPageId!));
      }
      return newSession;
    });
  }, []);

  /**
   * Create a new project
   */
  const newProject = useCallback((name?: string) => {
    const proj = createProject(name);
    setProject(proj);
    setSession(createSessionState(proj.startPageId || undefined));
  }, []);

  /**
   * Load a project from data
   */
  const loadProjectData = useCallback((proj: Project) => {
    setProject(proj);
    setSession(createSessionState(proj.activePageId || proj.startPageId || undefined));
  }, []);

  return {
    project,
    session,
    activePage,
    createNewPage,
    selectPage,
    updateActivePageHtml,
    deletePage,
    renamePage,
    setStartPage,
    navigateToPath,
    goBack,
    goForward,
    canGoBack,
    canGoForward,
    newProject,
    loadProject: loadProjectData,
    pages,
  };
}

export default useProject;
