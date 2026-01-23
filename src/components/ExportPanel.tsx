/**
 * ExportPanel Component
 *
 * Provides UI for project export functionality including:
 * - Save/load project files
 * - ZIP export with all pages and GOV.UK assets
 * - Copy HTML to clipboard
 */

import { useState, useRef } from 'react';
import type { Project } from '../types/project';
import {
  saveProjectToFile,
  loadProjectFromFile,
  exportProjectAsZip,
  copyAllPagesHtml,
} from '../lib/export';

export interface ExportPanelProps {
  /** Current project */
  project: Project;
  /** Callback when project is loaded from file */
  onProjectLoad: (project: Project) => void;
  /** Whether the panel is collapsed */
  collapsed?: boolean;
  /** Callback to toggle collapsed state */
  onToggleCollapse?: () => void;
}

export function ExportPanel({
  project,
  onProjectLoad,
  collapsed = false,
  onToggleCollapse,
}: ExportPanelProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pageCount = Object.keys(project.pages).length;

  // Clear message after timeout
  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleSaveProject = async () => {
    setIsSaving(true);
    try {
      const result = saveProjectToFile(project);
      if (result.success) {
        showMessage('success', `Saved: ${result.filename}`);
      } else {
        showMessage('error', result.error || 'Save failed');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadProject = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      const loadedProject = await loadProjectFromFile(file);
      onProjectLoad(loadedProject);
      showMessage('success', `Loaded: ${loadedProject.name}`);
    } catch (error) {
      showMessage('error', error instanceof Error ? error.message : 'Load failed');
    } finally {
      setIsLoading(false);
      // Reset input so same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const result = await exportProjectAsZip(project);
      if (result.success) {
        showMessage('success', `Exported: ${result.filename}`);
      } else {
        showMessage('error', result.error || 'Export failed');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyAllHtml = async () => {
    const success = await copyAllPagesHtml(project);
    if (success) {
      showMessage('success', 'Copied all HTML to clipboard');
    } else {
      showMessage('error', 'Failed to copy to clipboard');
    }
  };

  if (collapsed) {
    return (
      <div
        style={{
          width: '48px',
          backgroundColor: '#f3f2f1',
          borderLeft: '1px solid #b1b4b6',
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
            backgroundColor: '#1d70b8',
            color: '#ffffff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 700,
          }}
          title="Export options"
        >
          {'\u21E9'}
        </button>

        <div
          style={{
            marginTop: '8px',
            fontSize: '10px',
            color: '#505a5f',
            textAlign: 'center',
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
          }}
        >
          Export
        </div>
      </div>
    );
  }

  return (
    <aside
      style={{
        width: '280px',
        backgroundColor: '#f3f2f1',
        borderLeft: '1px solid #b1b4b6',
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
          backgroundColor: '#ffffff',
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
          Export
        </h2>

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
            title="Collapse panel"
          >
            &raquo;
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.govuk-project.json"
        onChange={handleFileSelected}
        style={{ display: 'none' }}
      />

      {/* Content */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px',
        }}
      >
        {/* Message */}
        {message && (
          <div
            style={{
              padding: '8px 12px',
              backgroundColor: message.type === 'success' ? '#00703c' : '#d4351c',
              color: '#ffffff',
              borderRadius: '4px',
              marginBottom: '12px',
              fontSize: '13px',
            }}
          >
            {message.text}
          </div>
        )}

        {/* Project info */}
        <div
          style={{
            padding: '12px',
            backgroundColor: '#ffffff',
            border: '1px solid #b1b4b6',
            borderRadius: '4px',
            marginBottom: '16px',
          }}
        >
          <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 700 }}>
            {project.name}
          </p>
          <p style={{ margin: 0, fontSize: '12px', color: '#505a5f' }}>
            {pageCount} page{pageCount !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Project File Section */}
        <div style={{ marginBottom: '16px' }}>
          <h3
            style={{
              margin: '0 0 8px 0',
              fontSize: '14px',
              fontWeight: 700,
              color: '#0b0c0c',
            }}
          >
            Project File
          </h3>
          <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#505a5f' }}>
            Save or load your project as a JSON file.
          </p>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleSaveProject}
              disabled={isSaving}
              style={{
                flex: 1,
                padding: '10px 12px',
                fontSize: '14px',
                fontWeight: 700,
                color: '#ffffff',
                backgroundColor: isSaving ? '#b1b4b6' : '#1d70b8',
                border: 'none',
                borderRadius: '4px',
                cursor: isSaving ? 'not-allowed' : 'pointer',
              }}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
            <button
              onClick={handleLoadProject}
              disabled={isLoading}
              style={{
                flex: 1,
                padding: '10px 12px',
                fontSize: '14px',
                fontWeight: 700,
                color: '#1d70b8',
                backgroundColor: '#ffffff',
                border: '2px solid #1d70b8',
                borderRadius: '4px',
                cursor: isLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {isLoading ? 'Loading...' : 'Load'}
            </button>
          </div>
        </div>

        {/* ZIP Export Section */}
        <div style={{ marginBottom: '16px' }}>
          <h3
            style={{
              margin: '0 0 8px 0',
              fontSize: '14px',
              fontWeight: 700,
              color: '#0b0c0c',
            }}
          >
            Export as ZIP
          </h3>
          <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#505a5f' }}>
            Download all pages as HTML files with GOV.UK Frontend assets included.
          </p>

          <button
            onClick={handleExportZip}
            disabled={isExporting || pageCount === 0}
            style={{
              width: '100%',
              padding: '10px 12px',
              fontSize: '14px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor: isExporting || pageCount === 0 ? '#b1b4b6' : '#00703c',
              border: 'none',
              borderRadius: '4px',
              cursor: isExporting || pageCount === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            {isExporting ? 'Exporting...' : 'Download ZIP'}
          </button>
        </div>

        {/* Copy HTML Section */}
        <div style={{ marginBottom: '16px' }}>
          <h3
            style={{
              margin: '0 0 8px 0',
              fontSize: '14px',
              fontWeight: 700,
              color: '#0b0c0c',
            }}
          >
            Copy HTML
          </h3>
          <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#505a5f' }}>
            Copy all page HTML to clipboard for use elsewhere.
          </p>

          <button
            onClick={handleCopyAllHtml}
            disabled={pageCount === 0}
            style={{
              width: '100%',
              padding: '10px 12px',
              fontSize: '14px',
              fontWeight: 700,
              color: '#0b0c0c',
              backgroundColor: '#f3f2f1',
              border: '2px solid #0b0c0c',
              borderRadius: '4px',
              cursor: pageCount === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            Copy All HTML
          </button>
        </div>

        {/* Help text */}
        <div
          style={{
            padding: '12px',
            backgroundColor: '#ffffff',
            border: '1px solid #b1b4b6',
            borderRadius: '4px',
            fontSize: '12px',
            color: '#505a5f',
          }}
        >
          <p style={{ margin: '0 0 8px 0', fontWeight: 700 }}>Tips:</p>
          <ul style={{ margin: 0, paddingLeft: '16px' }}>
            <li>Use &quot;Save&quot; to backup your work</li>
            <li>ZIP includes all GOV.UK styling</li>
            <li>HTML can be pasted into prototyping tools</li>
          </ul>
        </div>
      </div>
    </aside>
  );
}

export default ExportPanel;
