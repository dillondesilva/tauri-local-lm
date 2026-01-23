/**
 * PageList Component
 *
 * Sidebar component for managing multiple prototype pages.
 * Provides page listing, selection, creation, renaming, and deletion.
 */

import { useState, useCallback } from 'react';
import type { Page, Project } from '../types/project';

export interface PageListProps {
  /** The current project */
  project: Project;
  /** Currently active page ID */
  activePageId: string | null;
  /** Callback when a page is selected */
  onPageSelect: (pageId: string) => void;
  /** Callback when a new page is created */
  onPageCreate: (name: string) => void;
  /** Callback when a page is renamed */
  onPageRename: (pageId: string, newName: string) => void;
  /** Callback when a page is deleted */
  onPageDelete: (pageId: string) => void;
  /** Callback when a page is set as the start page */
  onSetStartPage: (pageId: string) => void;
  /** Whether the sidebar is collapsed */
  collapsed?: boolean;
  /** Callback to toggle collapsed state */
  onToggleCollapse?: () => void;
}

export function PageList({
  project,
  activePageId,
  onPageSelect,
  onPageCreate,
  onPageRename,
  onPageDelete,
  onSetStartPage,
  collapsed = false,
  onToggleCollapse,
}: PageListProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Get pages sorted by creation date
  const pages = Object.values(project.pages).sort(
    (a, b) => a.createdAt - b.createdAt
  );

  const handleCreatePage = useCallback(() => {
    if (newPageName.trim()) {
      onPageCreate(newPageName.trim());
      setNewPageName('');
      setIsCreating(false);
    }
  }, [newPageName, onPageCreate]);

  const handleStartRename = useCallback((page: Page) => {
    setEditingPageId(page.id);
    setEditingName(page.name);
  }, []);

  const handleFinishRename = useCallback(() => {
    if (editingPageId && editingName.trim()) {
      onPageRename(editingPageId, editingName.trim());
    }
    setEditingPageId(null);
    setEditingName('');
  }, [editingPageId, editingName, onPageRename]);

  const handleDeletePage = useCallback(
    (pageId: string) => {
      // Don't allow deleting the last page
      if (pages.length <= 1) return;

      // Confirm deletion
      if (window.confirm('Are you sure you want to delete this page?')) {
        onPageDelete(pageId);
      }
    },
    [pages.length, onPageDelete]
  );

  if (collapsed) {
    return (
      <div
        style={{
          width: '48px',
          backgroundColor: '#f3f2f1',
          borderRight: '1px solid #b1b4b6',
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
            backgroundColor: '#ffffff',
            border: '1px solid #b1b4b6',
            borderRadius: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
          }}
          title="Expand page list"
        >
          &raquo;
        </button>

        {/* Page count indicator */}
        <div
          style={{
            marginTop: '12px',
            fontSize: '12px',
            color: '#505a5f',
            textAlign: 'center',
          }}
        >
          {pages.length}
          <br />
          {pages.length === 1 ? 'page' : 'pages'}
        </div>
      </div>
    );
  }

  return (
    <aside
      style={{
        width: '240px',
        backgroundColor: '#f3f2f1',
        borderRight: '1px solid #b1b4b6',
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
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: '16px',
            fontWeight: 700,
            color: '#0b0c0c',
          }}
        >
          Pages
        </h2>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={() => setIsCreating(true)}
            style={{
              padding: '4px 8px',
              fontSize: '12px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor: '#00703c',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
            title="Add new page"
          >
            + Add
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
              title="Collapse page list"
            >
              &laquo;
            </button>
          )}
        </div>
      </div>

      {/* New Page Form */}
      {isCreating && (
        <div
          style={{
            padding: '12px',
            borderBottom: '1px solid #b1b4b6',
            backgroundColor: '#ffffff',
          }}
        >
          <input
            type="text"
            value={newPageName}
            onChange={(e) => setNewPageName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreatePage();
              if (e.key === 'Escape') setIsCreating(false);
            }}
            placeholder="Page name..."
            autoFocus
            style={{
              width: '100%',
              padding: '8px',
              fontSize: '14px',
              border: '2px solid #0b0c0c',
              borderRadius: '0',
              marginBottom: '8px',
              boxSizing: 'border-box',
            }}
          />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleCreatePage}
              disabled={!newPageName.trim()}
              style={{
                flex: 1,
                padding: '6px',
                fontSize: '12px',
                fontWeight: 700,
                color: '#ffffff',
                backgroundColor: newPageName.trim() ? '#00703c' : '#b1b4b6',
                border: 'none',
                cursor: newPageName.trim() ? 'pointer' : 'not-allowed',
              }}
            >
              Create
            </button>
            <button
              onClick={() => {
                setIsCreating(false);
                setNewPageName('');
              }}
              style={{
                flex: 1,
                padding: '6px',
                fontSize: '12px',
                fontWeight: 700,
                color: '#0b0c0c',
                backgroundColor: '#f3f2f1',
                border: '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Page List */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '8px 0',
        }}
      >
        {pages.map((page) => (
          <div
            key={page.id}
            style={{
              padding: '8px 12px',
              backgroundColor:
                page.id === activePageId ? '#ffffff' : 'transparent',
              borderLeft:
                page.id === activePageId
                  ? '4px solid #1d70b8'
                  : '4px solid transparent',
              cursor: 'pointer',
              transition: 'all 0.1s ease',
            }}
            onClick={() => {
              if (editingPageId !== page.id) {
                onPageSelect(page.id);
              }
            }}
          >
            {editingPageId === page.id ? (
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFinishRename();
                  if (e.key === 'Escape') {
                    setEditingPageId(null);
                    setEditingName('');
                  }
                }}
                onBlur={handleFinishRename}
                autoFocus
                style={{
                  width: '100%',
                  padding: '4px',
                  fontSize: '14px',
                  border: '1px solid #0b0c0c',
                  boxSizing: 'border-box',
                }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      fontSize: '14px',
                      fontWeight: page.id === activePageId ? 700 : 400,
                      color: '#0b0c0c',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {page.name}
                  </span>

                  {page.id === project.startPageId && (
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '2px 4px',
                        backgroundColor: '#1d70b8',
                        color: '#ffffff',
                        borderRadius: '2px',
                      }}
                    >
                      Start
                    </span>
                  )}
                </div>

                <div
                  style={{
                    fontSize: '12px',
                    color: '#505a5f',
                    marginTop: '2px',
                  }}
                >
                  {page.path}
                </div>

                {/* Page Actions */}
                {page.id === activePageId && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '4px',
                      marginTop: '8px',
                    }}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartRename(page);
                      }}
                      style={{
                        padding: '2px 6px',
                        fontSize: '11px',
                        color: '#1d70b8',
                        backgroundColor: 'transparent',
                        border: '1px solid #1d70b8',
                        borderRadius: '2px',
                        cursor: 'pointer',
                      }}
                    >
                      Rename
                    </button>

                    {page.id !== project.startPageId && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetStartPage(page.id);
                        }}
                        style={{
                          padding: '2px 6px',
                          fontSize: '11px',
                          color: '#505a5f',
                          backgroundColor: 'transparent',
                          border: '1px solid #b1b4b6',
                          borderRadius: '2px',
                          cursor: 'pointer',
                        }}
                      >
                        Set as start
                      </button>
                    )}

                    {pages.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePage(page.id);
                        }}
                        style={{
                          padding: '2px 6px',
                          fontSize: '11px',
                          color: '#d4351c',
                          backgroundColor: 'transparent',
                          border: '1px solid #d4351c',
                          borderRadius: '2px',
                          cursor: 'pointer',
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Footer with page count */}
      <div
        style={{
          padding: '8px 12px',
          borderTop: '1px solid #b1b4b6',
          fontSize: '12px',
          color: '#505a5f',
        }}
      >
        {pages.length} {pages.length === 1 ? 'page' : 'pages'}
      </div>
    </aside>
  );
}

export default PageList;
