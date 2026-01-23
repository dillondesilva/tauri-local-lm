/**
 * GOV.UK AI Offline Prototyping Tool
 *
 * Main application component with:
 * - Multi-backend LLM support
 * - RAG-powered component generation
 * - CSS validation
 * - Error handling UI
 */

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import './App.css';
import ReactMarkdown from 'react-markdown';
import {
  useSettings,
  useLLMBackend,
  useGovukDatabases,
  useProject,
  useAccessibility,
  useValidation,
} from './hooks';
import {
  Settings,
  LoadingState,
  ServerStatus,
  ErrorState,
  ConnectionError,
  ErrorBanner,
  Preview,
  PageList,
  A11yPanel,
  ValidationPanel,
  ExportPanel,
} from './components';
import type { Message } from './types/llm';
import type { ViewportSize } from './components/Preview';
import type { A11yIssue } from './hooks/useAccessibility';

/**
 * Extract HTML content from a message
 * Looks for code blocks with HTML or raw HTML tags
 */
function extractHtmlFromMessage(content: string): string | null {
  // Try to find HTML in code blocks first (```html ... ``` or ``` ... ```)
  const codeBlockMatch = content.match(/```(?:html)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    const code = codeBlockMatch[1].trim();
    // Check if it looks like HTML
    if (code.includes('<') && code.includes('>')) {
      return code;
    }
  }

  // Look for raw HTML content (starting with < and containing common GOV.UK classes)
  const htmlMatch = content.match(/<[^>]+class="govuk-[^"]*"[^>]*>[\s\S]*?<\/[^>]+>/);
  if (htmlMatch) {
    return htmlMatch[0];
  }

  // Try to find any HTML-like content
  const anyHtmlMatch = content.match(/<([a-z][a-z0-9]*)[^>]*>[\s\S]*?<\/\1>/i);
  if (anyHtmlMatch) {
    return anyHtmlMatch[0];
  }

  return null;
}

// Session storage key for persisting conversation
const SESSION_STORAGE_KEY = 'govuk-prototyper-messages';

function App() {
  // Load messages from sessionStorage on mount
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [viewport, setViewport] = useState<ViewportSize>('desktop');
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const [editInput, setEditInput] = useState('');
  const [generationStartTime, setGenerationStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Panel visibility state
  const [showPageList, setShowPageList] = useState(true);
  const [showA11yPanel, setShowA11yPanel] = useState(false);
  const [showValidationPanel, setShowValidationPanel] = useState(false);
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [highlightSelector, setHighlightSelector] = useState<string | null>(null);

  // Ref for auto-scrolling chat
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Settings management
  const { settings, setSettings } = useSettings();

  // LLM backend management
  const {
    status,
    isReady,
    switchBackend,
    generate,
    testConnection,
    retryConnection,
  } = useLLMBackend(settings);

  // GOV.UK databases (RAG + CSS validation)
  const { status: dbStatus, reloadDatabases } = useGovukDatabases();

  // Project management (multi-page support)
  const {
    project,
    activePage,
    createNewPage,
    selectPage,
    updateActivePageHtml,
    deletePage,
    renamePage,
    setStartPage,
    loadProject,
  } = useProject();

  // Accessibility testing
  const {
    results: a11yResults,
    runTest: runA11yTest,
  } = useAccessibility();

  // HTML validation
  const {
    state: validationState,
    validate: validateHtml,
    autoFix: autoFixHtml,
  } = useValidation();

  // Extract the latest HTML from assistant messages for preview
  // Use active page HTML if available, otherwise extract from messages
  const previewHtml = useMemo(() => {
    // If there's an active page with HTML, use that
    if (activePage?.html) {
      return activePage.html;
    }
    // Otherwise, find the last assistant message that contains HTML
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.role === 'assistant') {
        const html = extractHtmlFromMessage(msg.content);
        if (html) return html;
      }
    }
    return '';
  }, [messages, activePage]);

  // Update active page HTML when new HTML is generated
  useEffect(() => {
    if (activePage && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.role === 'assistant') {
        const html = extractHtmlFromMessage(lastMsg.content);
        if (html && html !== activePage.html) {
          updateActivePageHtml(html);
        }
      }
    }
  }, [messages, activePage, updateActivePageHtml]);

  // Handle accessibility issue click to highlight element
  const handleA11yIssueClick = useCallback((issue: A11yIssue) => {
    setHighlightSelector(issue.selector);
    // Clear highlight after 5 seconds
    setTimeout(() => setHighlightSelector(null), 5000);
  }, []);

  // Run accessibility test
  const handleRunA11yTest = useCallback(() => {
    if (previewHtml) {
      runA11yTest(previewHtml);
    }
  }, [previewHtml, runA11yTest]);

  // Run validation
  const handleRunValidation = useCallback(() => {
    if (previewHtml) {
      validateHtml(previewHtml);
    }
  }, [previewHtml, validateHtml]);

  // Auto-fix and update
  const handleAutoFix = useCallback(async () => {
    if (previewHtml) {
      const result = await autoFixHtml(previewHtml);
      if (result.fixCount > 0 && activePage) {
        updateActivePageHtml(result.html);
      }
      return result;
    }
    return { html: previewHtml, fixesApplied: [], fixCount: 0 };
  }, [previewHtml, autoFixHtml, activePage, updateActivePageHtml]);

  // Clear error after a timeout
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 10000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isGenerating]);

  // Persist messages to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage errors
    }
  }, [messages]);

  // Track elapsed time during generation
  useEffect(() => {
    if (isGenerating && generationStartTime) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - generationStartTime) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setElapsedTime(0);
    }
  }, [isGenerating, generationStartTime]);

  // Core generation logic shared by send and regenerate
  const generateResponse = useCallback(async (conversationMessages: Message[]) => {
    setIsGenerating(true);
    setGenerationStartTime(Date.now());
    setError(null);

    try {
      // Format the conversation for the prompt
      const conversationHistory = conversationMessages
        .map((msg) => `<start_of_turn>${msg.role}\n${msg.content}<end_of_turn>\n`)
        .join('');

      const prompt = `<bos>${conversationHistory}<start_of_turn>model\n`;

      const response = await generate(prompt, { maxTokens: 512 });

      const assistantMessage: Message = {
        role: 'assistant',
        content: response,
      };
      setMessages([...conversationMessages, assistantMessage]);
    } catch (err) {
      console.error('Error calling LLM:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(`Generation failed: ${errorMsg}`);

      const errorMessage: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error while processing your request.',
      };
      setMessages([...conversationMessages, errorMessage]);
    } finally {
      setIsGenerating(false);
      setGenerationStartTime(null);
    }
  }, [generate]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !isReady || isGenerating) return;

    const userMessage: Message = { role: 'user', content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');

    await generateResponse(newMessages);
  }

  // Edit and regenerate from a specific message
  function startEditMessage(index: number) {
    if (messages[index].role !== 'user') return;
    setEditingMessageIndex(index);
    setEditInput(messages[index].content);
  }

  function cancelEdit() {
    setEditingMessageIndex(null);
    setEditInput('');
  }

  async function submitEdit() {
    if (editingMessageIndex === null || !editInput.trim() || isGenerating) return;

    // Keep messages up to and including the edited message
    const newMessages = messages.slice(0, editingMessageIndex);
    const editedMessage: Message = { role: 'user', content: editInput.trim() };
    newMessages.push(editedMessage);

    setMessages(newMessages);
    setEditingMessageIndex(null);
    setEditInput('');

    await generateResponse(newMessages);
  }

  // Regenerate the last assistant response
  async function regenerateLastResponse() {
    if (isGenerating || messages.length < 2) return;

    // Find the last user message and remove the assistant response after it
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }

    if (lastUserIndex === -1) return;

    const newMessages = messages.slice(0, lastUserIndex + 1);
    setMessages(newMessages);

    await generateResponse(newMessages);
  }

  // Clear conversation
  function clearConversation() {
    setMessages([]);
    setEditingMessageIndex(null);
    setEditInput('');
  }

  function handleCopyHtml(content: string) {
    navigator.clipboard.writeText(content).then(
      () => {
        // Could show a toast notification here
        console.log('HTML copied to clipboard');
      },
      (err) => {
        console.error('Failed to copy:', err);
        setError('Failed to copy to clipboard');
      }
    );
  }

  // Show loading screen while backend is starting
  if (!isReady && status.isStarting) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'column',
          backgroundColor: '#f3f2f1',
        }}
      >
        <LoadingState
          type="server-starting"
          message={`Starting ${status.type} backend...`}
        />

        {status.error && (
          <ErrorState
            type="connection"
            message={status.error}
            onRetry={retryConnection}
            onDismiss={() => setShowSettings(true)}
          />
        )}

        <button
          onClick={() => setShowSettings(true)}
          style={{
            marginTop: '20px',
            padding: '10px 20px',
            fontSize: '16px',
            fontWeight: 700,
            color: '#1d70b8',
            backgroundColor: '#ffffff',
            border: '2px solid #1d70b8',
            cursor: 'pointer',
          }}
        >
          Open Settings
        </button>

        {showSettings && (
          <Settings
            settings={settings}
            onSettingsChange={setSettings}
            onBackendSwitch={switchBackend}
            onTestConnection={testConnection}
            currentBackendStatus={status}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>
    );
  }

  // Show connection error if backend failed to connect
  if (!isReady && !status.isStarting && status.error) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '20px',
          backgroundColor: '#f3f2f1',
        }}
      >
        <div style={{ maxWidth: '600px', width: '100%' }}>
          <ConnectionError
            backendType={status.type}
            onRetry={retryConnection}
            onOpenSettings={() => setShowSettings(true)}
          />
        </div>

        {showSettings && (
          <Settings
            settings={settings}
            onSettingsChange={setSettings}
            onBackendSwitch={switchBackend}
            onTestConnection={testConnection}
            currentBackendStatus={status}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="app-container" style={{ display: 'flex', height: '100vh', flexDirection: 'column' }}>
      {/* Error Banner */}
      {error && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100 }}>
          <ErrorBanner
            title="Error"
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Main Content Area - Split Pane */}
      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
          marginTop: error ? '60px' : 0,
        }}
      >
        {/* Page List Sidebar */}
        {showPageList && (
          <PageList
            project={project}
            activePageId={activePage?.id ?? null}
            onPageSelect={selectPage}
            onPageCreate={createNewPage}
            onPageDelete={deletePage}
            onPageRename={renamePage}
            onSetStartPage={setStartPage}
            collapsed={false}
            onToggleCollapse={() => setShowPageList(false)}
          />
        )}

        {/* Chat Area */}
        <main
          className="chat-container"
          style={{
            flex: 1,
            minWidth: '350px',
            display: 'flex',
            flexDirection: 'column',
            padding: '1rem',
            overflow: 'hidden',
            borderRight: showPreview ? '1px solid #b1b4b6' : 'none',
          }}
        >
        {/* Header with status and settings */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            paddingBottom: '0.5rem',
            borderBottom: '1px solid #b1b4b6',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ServerStatus
              isConnected={status.isConnected}
              isConnecting={status.isStarting}
              backendType={status.type}
            />

            {/* Database status indicator */}
            {!dbStatus.isLoading && (
              <span
                style={{
                  fontSize: '12px',
                  color: dbStatus.componentsLoaded ? '#00703c' : '#f47738',
                }}
              >
                {dbStatus.componentsLoaded ? 'RAG ready' : 'RAG unavailable'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {messages.length > 0 && (
              <button
                onClick={clearConversation}
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#d4351c',
                  backgroundColor: '#ffffff',
                  border: '1px solid #d4351c',
                  cursor: 'pointer',
                }}
                title="Clear conversation"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => setShowPageList(!showPageList)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: showPageList ? '#ffffff' : '#0b0c0c',
                backgroundColor: showPageList ? '#505a5f' : '#f3f2f1',
                border: showPageList ? 'none' : '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
              title="Toggle page list"
            >
              Pages
            </button>
            <button
              onClick={() => setShowPreview(!showPreview)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: showPreview ? '#ffffff' : '#0b0c0c',
                backgroundColor: showPreview ? '#1d70b8' : '#f3f2f1',
                border: showPreview ? 'none' : '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
              title="Toggle preview"
            >
              Preview
            </button>
            <button
              onClick={() => setShowA11yPanel(!showA11yPanel)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: showA11yPanel ? '#ffffff' : '#0b0c0c',
                backgroundColor: showA11yPanel ? '#00703c' : '#f3f2f1',
                border: showA11yPanel ? 'none' : '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
              title="Toggle accessibility panel"
            >
              A11y
            </button>
            <button
              onClick={() => setShowValidationPanel(!showValidationPanel)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: showValidationPanel ? '#ffffff' : '#0b0c0c',
                backgroundColor: showValidationPanel ? '#f47738' : '#f3f2f1',
                border: showValidationPanel ? 'none' : '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
              title="Toggle validation panel"
            >
              Validate
            </button>
            <button
              onClick={() => setShowExportPanel(!showExportPanel)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: showExportPanel ? '#ffffff' : '#0b0c0c',
                backgroundColor: showExportPanel ? '#912b88' : '#f3f2f1',
                border: showExportPanel ? 'none' : '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
              title="Toggle export panel"
            >
              Export
            </button>
            <button
              onClick={() => setShowSettings(true)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                color: '#0b0c0c',
                backgroundColor: '#f3f2f1',
                border: '1px solid #b1b4b6',
                cursor: 'pointer',
              }}
            >
              Settings
            </button>
          </div>
        </div>

        {/* Database loading indicator */}
        {dbStatus.isLoading && (
          <div
            style={{
              padding: '8px 12px',
              backgroundColor: '#f3f2f1',
              borderRadius: '4px',
              marginBottom: '1rem',
              fontSize: '14px',
              color: '#505a5f',
            }}
          >
            Loading component documentation...
          </div>
        )}

        {/* Database error */}
        {dbStatus.error && (
          <div
            style={{
              padding: '8px 12px',
              backgroundColor: '#f47738',
              color: '#ffffff',
              borderRadius: '4px',
              marginBottom: '1rem',
              fontSize: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>Failed to load component docs: {dbStatus.error}</span>
            <button
              onClick={reloadDatabases}
              style={{
                padding: '4px 8px',
                fontSize: '12px',
                backgroundColor: '#ffffff',
                color: '#f47738',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Messages */}
        <div
          className="chat-messages"
          style={{
            flex: 1,
            overflowY: 'auto',
            marginBottom: '1rem',
            paddingRight: '0.5rem',
          }}
        >
          {messages.length === 0 && (
            <div
              style={{
                textAlign: 'center',
                color: '#505a5f',
                marginTop: '2rem',
                padding: '20px',
              }}
            >
              <h2
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#0b0c0c',
                  marginBottom: '12px',
                }}
              >
                GOV.UK Prototyping Tool
              </h2>
              <p style={{ fontSize: '16px', marginBottom: '8px' }}>
                Generate GOV.UK Design System components with AI.
              </p>
              <p style={{ fontSize: '14px' }}>
                Using: {settings.backends[settings.activeBackend].model}
              </p>

              {/* Example prompts - organized by category */}
              <div
                style={{
                  marginTop: '24px',
                  textAlign: 'left',
                  maxWidth: '600px',
                  margin: '24px auto 0',
                }}
              >
                {/* Form Components */}
                <div style={{ marginBottom: '16px' }}>
                  <p
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#505a5f',
                      textTransform: 'uppercase',
                      marginBottom: '8px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    Form Components
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {[
                      'Create a text input for full name with validation hint',
                      'Create a date input asking for date of birth',
                      'Create checkboxes for selecting notification preferences',
                      'Create a textarea for additional comments (max 500 chars)',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => setInput(prompt)}
                        style={{
                          padding: '8px 12px',
                          fontSize: '13px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #b1b4b6',
                          borderRadius: '4px',
                          color: '#0b0c0c',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Navigation & Layout */}
                <div style={{ marginBottom: '16px' }}>
                  <p
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#505a5f',
                      textTransform: 'uppercase',
                      marginBottom: '8px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    Navigation & Layout
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {[
                      'Create breadcrumbs for a service application',
                      'Create a back link to the previous page',
                      'Create a summary list showing user details',
                      'Create tabs for switching between sections',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => setInput(prompt)}
                        style={{
                          padding: '8px 12px',
                          fontSize: '13px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #b1b4b6',
                          borderRadius: '4px',
                          color: '#0b0c0c',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Feedback & Alerts */}
                <div style={{ marginBottom: '16px' }}>
                  <p
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#505a5f',
                      textTransform: 'uppercase',
                      marginBottom: '8px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    Feedback & Alerts
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {[
                      'Create an error summary with form validation errors',
                      'Create a success notification panel',
                      'Create a warning callout about deadline',
                      'Create an inset text explaining important information',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => setInput(prompt)}
                        style={{
                          padding: '8px 12px',
                          fontSize: '13px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #b1b4b6',
                          borderRadius: '4px',
                          color: '#0b0c0c',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {messages.map((msg, index) => {
            const isLastAssistant = msg.role === 'assistant' && index === messages.length - 1;
            const isEditing = editingMessageIndex === index;

            return (
              <div
                key={index}
                style={{
                  margin: '0.5rem 0',
                  textAlign: msg.role === 'user' ? 'right' : 'left',
                }}
              >
                {isEditing ? (
                  // Edit mode for user messages
                  <div
                    style={{
                      display: 'inline-block',
                      backgroundColor: '#f3f2f1',
                      padding: '12px 16px',
                      borderRadius: '4px',
                      maxWidth: '80%',
                      width: '100%',
                    }}
                  >
                    <textarea
                      value={editInput}
                      onChange={(e) => setEditInput(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: '60px',
                        padding: '8px',
                        fontSize: '14px',
                        border: '2px solid #0b0c0c',
                        borderRadius: '0',
                        resize: 'vertical',
                      }}
                      autoFocus
                    />
                    <div style={{ marginTop: '8px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button
                        onClick={cancelEdit}
                        style={{
                          padding: '6px 12px',
                          fontSize: '12px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #b1b4b6',
                          borderRadius: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={submitEdit}
                        disabled={!editInput.trim() || isGenerating}
                        style={{
                          padding: '6px 12px',
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#ffffff',
                          backgroundColor: !editInput.trim() || isGenerating ? '#b1b4b6' : '#00703c',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: !editInput.trim() || isGenerating ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Save & Regenerate
                      </button>
                    </div>
                  </div>
                ) : (
                  // Normal message display
                  <div
                    style={{
                      display: 'inline-block',
                      backgroundColor: msg.role === 'user' ? '#1d70b8' : '#f3f2f1',
                      color: msg.role === 'user' ? '#ffffff' : '#0b0c0c',
                      padding: '12px 16px',
                      borderRadius: '4px',
                      maxWidth: '80%',
                      textAlign: 'left',
                      position: 'relative',
                    }}
                  >
                    <ReactMarkdown>{msg.content}</ReactMarkdown>

                    {/* Action buttons */}
                    <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {/* Edit button for user messages */}
                      {msg.role === 'user' && !isGenerating && (
                        <button
                          onClick={() => startEditMessage(index)}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            backgroundColor: 'rgba(255,255,255,0.9)',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            color: '#1d70b8',
                          }}
                        >
                          Edit
                        </button>
                      )}

                      {/* Copy button for assistant messages with HTML */}
                      {msg.role === 'assistant' && msg.content.includes('<') && (
                        <button
                          onClick={() => handleCopyHtml(msg.content)}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            backgroundColor: '#ffffff',
                            border: '1px solid #b1b4b6',
                            borderRadius: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          Copy HTML
                        </button>
                      )}

                      {/* Regenerate button for last assistant message */}
                      {isLastAssistant && !isGenerating && (
                        <button
                          onClick={regenerateLastResponse}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            backgroundColor: '#ffffff',
                            border: '1px solid #b1b4b6',
                            borderRadius: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          Regenerate
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Generation progress indicator */}
          {isGenerating && (
            <div style={{ margin: '0.5rem 0', textAlign: 'left' }}>
              <div
                style={{
                  display: 'inline-block',
                  backgroundColor: '#f3f2f1',
                  padding: '12px 16px',
                  borderRadius: '4px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid #b1b4b6',
                      borderTopColor: '#1d70b8',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite',
                    }}
                  />
                  <span style={{ color: '#0b0c0c', fontWeight: 500 }}>
                    Generating...
                  </span>
                  {elapsedTime > 0 && (
                    <span style={{ color: '#505a5f', fontSize: '12px' }}>
                      {elapsedTime}s
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>

        {/* Input form */}
        <form
          onSubmit={sendMessage}
          style={{
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            borderTop: '1px solid #b1b4b6',
            paddingTop: '16px',
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.currentTarget.value)}
            placeholder={
              isReady
                ? 'Describe the GOV.UK component you want to create...'
                : 'Waiting for backend...'
            }
            disabled={!isReady || isGenerating}
            style={{
              flex: 1,
              padding: '12px',
              fontSize: '16px',
              border: '2px solid #0b0c0c',
              borderRadius: '0',
            }}
          />
          <button
            type="submit"
            disabled={!isReady || isGenerating || !input.trim()}
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: 700,
              color: '#ffffff',
              backgroundColor:
                !isReady || isGenerating || !input.trim() ? '#b1b4b6' : '#00703c',
              border: 'none',
              cursor:
                !isReady || isGenerating || !input.trim()
                  ? 'not-allowed'
                  : 'pointer',
              boxShadow:
                !isReady || isGenerating || !input.trim()
                  ? 'none'
                  : '0 2px 0 #002d18',
            }}
          >
            {isGenerating ? 'Generating...' : 'Generate'}
          </button>
        </form>
        </main>

        {/* Preview Pane */}
        {showPreview && (
          <aside
            style={{
              flex: 1,
              minWidth: '350px',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: '#dee0e2',
              overflow: 'hidden',
            }}
          >
            <Preview
              html={previewHtml}
              showControls={true}
              initialViewport={viewport}
              onViewportChange={setViewport}
              title={activePage?.name ?? 'GOV.UK Component Preview'}
              highlightSelector={highlightSelector}
            />
          </aside>
        )}

        {/* Accessibility Panel */}
        {showA11yPanel && (
          <A11yPanel
            results={a11yResults}
            onRunTest={handleRunA11yTest}
            onIssueClick={handleA11yIssueClick}
            collapsed={false}
            onToggleCollapse={() => setShowA11yPanel(false)}
          />
        )}

        {/* Validation Panel */}
        {showValidationPanel && (
          <ValidationPanel
            result={validationState.result}
            isValidating={validationState.isValidating}
            onValidate={handleRunValidation}
            onAutoFix={handleAutoFix}
            collapsed={false}
            onToggleCollapse={() => setShowValidationPanel(false)}
            error={validationState.error}
          />
        )}

        {/* Export Panel */}
        {showExportPanel && (
          <ExportPanel
            project={project}
            onProjectLoad={loadProject}
            collapsed={false}
            onToggleCollapse={() => setShowExportPanel(false)}
          />
        )}
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <Settings
          settings={settings}
          onSettingsChange={setSettings}
          onBackendSwitch={switchBackend}
          onTestConnection={testConnection}
          currentBackendStatus={status}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
