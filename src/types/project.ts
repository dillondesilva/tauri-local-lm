/**
 * Project Types
 *
 * Data structures for multi-page prototype support.
 * Enables creating, managing, and navigating between multiple prototype pages.
 */

/**
 * Represents a single page in the prototype
 */
export interface Page {
  /** Unique identifier for the page */
  id: string;
  /** Display name for the page */
  name: string;
  /** The generated HTML content */
  html: string;
  /** URL path for the page (e.g., "/start", "/question-1") */
  path: string;
  /** Links to other pages (extracted from HTML) */
  links: PageLink[];
  /** Timestamp when the page was created */
  createdAt: number;
  /** Timestamp when the page was last modified */
  updatedAt: number;
}

/**
 * Represents a link between pages
 */
export interface PageLink {
  /** The href attribute from the link */
  href: string;
  /** The link text */
  text: string;
  /** The target page ID (if internal link) */
  targetPageId?: string;
}

/**
 * Project state containing all pages and metadata
 */
export interface Project {
  /** Unique identifier for the project */
  id: string;
  /** Project name */
  name: string;
  /** All pages in the project */
  pages: Record<string, Page>;
  /** The ID of the currently active page */
  activePageId: string | null;
  /** The ID of the start/home page */
  startPageId: string | null;
  /** Project creation timestamp */
  createdAt: number;
  /** Project last modified timestamp */
  updatedAt: number;
  /** Project version for migration purposes */
  version: number;
}

/**
 * Form data persisted across page navigation
 */
export interface FormData {
  /** Page ID where the form data originated */
  pageId: string;
  /** Form field values keyed by field name/id */
  fields: Record<string, string | boolean | string[]>;
  /** Timestamp when data was saved */
  savedAt: number;
}

/**
 * Session state for the current prototype session
 */
export interface SessionState {
  /** Current page being viewed */
  currentPageId: string | null;
  /** Navigation history (stack of page IDs) */
  history: string[];
  /** Current position in history */
  historyIndex: number;
  /** Accumulated form data from all pages */
  formData: Record<string, FormData>;
}

/**
 * Generate a unique ID for pages/projects
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create a new empty page
 */
export function createPage(name: string, path?: string): Page {
  const id = generateId();
  const now = Date.now();

  return {
    id,
    name,
    html: '',
    path: path || `/${name.toLowerCase().replace(/\s+/g, '-')}`,
    links: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Create a new empty project
 */
export function createProject(name: string = 'Untitled Project'): Project {
  const id = generateId();
  const now = Date.now();

  // Create a default start page
  const startPage = createPage('Start', '/');

  return {
    id,
    name,
    pages: { [startPage.id]: startPage },
    activePageId: startPage.id,
    startPageId: startPage.id,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

/**
 * Create an initial session state
 */
export function createSessionState(startPageId?: string): SessionState {
  return {
    currentPageId: startPageId || null,
    history: startPageId ? [startPageId] : [],
    historyIndex: startPageId ? 0 : -1,
    formData: {},
  };
}

/**
 * Extract links from HTML content
 */
export function extractLinksFromHtml(html: string): PageLink[] {
  const links: PageLink[] = [];
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([^<]*)<\/a>/gi;

  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1];
    const text = match[2].trim();

    // Skip external links and anchor links
    if (!href.startsWith('http') && !href.startsWith('#') && !href.startsWith('mailto:')) {
      links.push({ href, text });
    }
  }

  return links;
}

/**
 * Update page with new HTML and extract links
 */
export function updatePageHtml(page: Page, html: string): Page {
  return {
    ...page,
    html,
    links: extractLinksFromHtml(html),
    updatedAt: Date.now(),
  };
}

/**
 * Navigate to a page and update session state
 */
export function navigateToPage(
  session: SessionState,
  pageId: string
): SessionState {
  // If we're not at the end of history, truncate forward history
  const newHistory = session.history.slice(0, session.historyIndex + 1);

  return {
    ...session,
    currentPageId: pageId,
    history: [...newHistory, pageId],
    historyIndex: newHistory.length,
  };
}

/**
 * Go back in navigation history
 */
export function goBack(session: SessionState): SessionState {
  if (session.historyIndex <= 0) return session;

  const newIndex = session.historyIndex - 1;
  return {
    ...session,
    currentPageId: session.history[newIndex],
    historyIndex: newIndex,
  };
}

/**
 * Go forward in navigation history
 */
export function goForward(session: SessionState): SessionState {
  if (session.historyIndex >= session.history.length - 1) return session;

  const newIndex = session.historyIndex + 1;
  return {
    ...session,
    currentPageId: session.history[newIndex],
    historyIndex: newIndex,
  };
}

/**
 * Save form data for a page
 */
export function saveFormData(
  session: SessionState,
  pageId: string,
  fields: Record<string, string | boolean | string[]>
): SessionState {
  return {
    ...session,
    formData: {
      ...session.formData,
      [pageId]: {
        pageId,
        fields,
        savedAt: Date.now(),
      },
    },
  };
}

/**
 * Get form data for a page
 */
export function getFormData(
  session: SessionState,
  pageId: string
): FormData | undefined {
  return session.formData[pageId];
}

/**
 * Project storage key for localStorage
 */
export const PROJECT_STORAGE_KEY = 'govuk-prototyper-project';
export const SESSION_STORAGE_KEY = 'govuk-prototyper-session';
