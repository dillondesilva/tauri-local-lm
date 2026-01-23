/**
 * State Bridge
 *
 * Manages persistence of project and session state to localStorage.
 * Provides auto-save and recovery functionality for multi-page prototypes.
 */

import type {
  Project,
  SessionState,
  Page,
} from '../types/project';

import {
  PROJECT_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  createProject,
  createSessionState,
} from '../types/project';

/**
 * Save project to localStorage
 */
export function saveProject(project: Project): void {
  try {
    const json = JSON.stringify(project);
    localStorage.setItem(PROJECT_STORAGE_KEY, json);
  } catch (error) {
    console.error('Failed to save project:', error);
  }
}

/**
 * Load project from localStorage
 * Returns null if no project exists or parsing fails
 */
export function loadProject(): Project | null {
  try {
    const json = localStorage.getItem(PROJECT_STORAGE_KEY);
    if (!json) return null;

    const project = JSON.parse(json) as Project;

    // Validate basic structure
    if (!project.id || !project.pages || typeof project.pages !== 'object') {
      console.warn('Invalid project structure in localStorage');
      return null;
    }

    return project;
  } catch (error) {
    console.error('Failed to load project:', error);
    return null;
  }
}

/**
 * Clear project from localStorage
 */
export function clearProject(): void {
  localStorage.removeItem(PROJECT_STORAGE_KEY);
}

/**
 * Save session state to sessionStorage (cleared on browser close)
 */
export function saveSession(session: SessionState): void {
  try {
    const json = JSON.stringify(session);
    sessionStorage.setItem(SESSION_STORAGE_KEY, json);
  } catch (error) {
    console.error('Failed to save session:', error);
  }
}

/**
 * Load session state from sessionStorage
 */
export function loadSession(): SessionState | null {
  try {
    const json = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!json) return null;

    const session = JSON.parse(json) as SessionState;
    return session;
  } catch (error) {
    console.error('Failed to load session:', error);
    return null;
  }
}

/**
 * Clear session from sessionStorage
 */
export function clearSession(): void {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

/**
 * Initialize or load project state
 * Returns existing project if available, otherwise creates new one
 */
export function initializeProject(name?: string): Project {
  const existing = loadProject();
  if (existing) {
    return existing;
  }
  return createProject(name);
}

/**
 * Initialize or load session state
 */
export function initializeSession(startPageId?: string): SessionState {
  const existing = loadSession();
  if (existing) {
    return existing;
  }
  return createSessionState(startPageId);
}

/**
 * Add a page to the project
 */
export function addPage(project: Project, page: Page): Project {
  const updatedProject: Project = {
    ...project,
    pages: {
      ...project.pages,
      [page.id]: page,
    },
    updatedAt: Date.now(),
  };

  saveProject(updatedProject);
  return updatedProject;
}

/**
 * Update a page in the project
 */
export function updatePage(project: Project, page: Page): Project {
  if (!project.pages[page.id]) {
    console.warn(`Page ${page.id} not found in project`);
    return project;
  }

  const updatedProject: Project = {
    ...project,
    pages: {
      ...project.pages,
      [page.id]: {
        ...page,
        updatedAt: Date.now(),
      },
    },
    updatedAt: Date.now(),
  };

  saveProject(updatedProject);
  return updatedProject;
}

/**
 * Delete a page from the project
 */
export function deletePage(project: Project, pageId: string): Project {
  const { [pageId]: deleted, ...remainingPages } = project.pages;

  if (!deleted) {
    return project;
  }

  // If we're deleting the active page, switch to another page
  let newActivePageId = project.activePageId;
  if (project.activePageId === pageId) {
    const pageIds = Object.keys(remainingPages);
    newActivePageId = pageIds.length > 0 ? pageIds[0] : null;
  }

  // If we're deleting the start page, set a new start page
  let newStartPageId = project.startPageId;
  if (project.startPageId === pageId) {
    const pageIds = Object.keys(remainingPages);
    newStartPageId = pageIds.length > 0 ? pageIds[0] : null;
  }

  const updatedProject: Project = {
    ...project,
    pages: remainingPages,
    activePageId: newActivePageId,
    startPageId: newStartPageId,
    updatedAt: Date.now(),
  };

  saveProject(updatedProject);
  return updatedProject;
}

/**
 * Rename a page in the project
 */
export function renamePage(
  project: Project,
  pageId: string,
  newName: string
): Project {
  const page = project.pages[pageId];
  if (!page) {
    return project;
  }

  const updatedPage: Page = {
    ...page,
    name: newName,
    // Update path based on new name
    path: `/${newName.toLowerCase().replace(/\s+/g, '-')}`,
    updatedAt: Date.now(),
  };

  return updatePage(project, updatedPage);
}

/**
 * Set the active page
 */
export function setActivePage(project: Project, pageId: string): Project {
  if (!project.pages[pageId]) {
    return project;
  }

  const updatedProject: Project = {
    ...project,
    activePageId: pageId,
    updatedAt: Date.now(),
  };

  saveProject(updatedProject);
  return updatedProject;
}

/**
 * Set the start page
 */
export function setStartPage(project: Project, pageId: string): Project {
  if (!project.pages[pageId]) {
    return project;
  }

  const updatedProject: Project = {
    ...project,
    startPageId: pageId,
    updatedAt: Date.now(),
  };

  saveProject(updatedProject);
  return updatedProject;
}

/**
 * Find a page by its path
 */
export function findPageByPath(project: Project, path: string): Page | undefined {
  return Object.values(project.pages).find((page) => page.path === path);
}

/**
 * Check if a path exists in the project
 */
export function pathExists(project: Project, path: string): boolean {
  return Object.values(project.pages).some((page) => page.path === path);
}

/**
 * Export project to a JSON string (for download)
 */
export function exportProjectJson(project: Project): string {
  return JSON.stringify(project, null, 2);
}

/**
 * Import project from a JSON string
 */
export function importProjectJson(json: string): Project | null {
  try {
    const project = JSON.parse(json) as Project;

    // Validate structure
    if (!project.id || !project.pages || typeof project.pages !== 'object') {
      return null;
    }

    return project;
  } catch {
    return null;
  }
}
