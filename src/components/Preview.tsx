/**
 * Preview Component
 *
 * Renders generated HTML in an isolated iframe with GOV.UK Frontend styling.
 * Supports responsive viewport controls for testing at different screen sizes.
 */

import { useState, useEffect, useRef, useCallback } from 'react';

export type ViewportSize = 'desktop' | 'tablet' | 'mobile';

export interface ViewportDimensions {
  width: number;
  height: number;
  label: string;
}

export const VIEWPORT_SIZES: Record<ViewportSize, ViewportDimensions> = {
  desktop: { width: 1280, height: 800, label: 'Desktop (1280px)' },
  tablet: { width: 768, height: 1024, label: 'Tablet (768px)' },
  mobile: { width: 375, height: 667, label: 'Mobile (375px)' },
};

/**
 * Navigation event from the preview iframe
 */
export interface NavigationEvent {
  /** The href that was clicked */
  href: string;
  /** The link text */
  text: string;
  /** Whether it's an external link */
  isExternal: boolean;
}

/**
 * Form submission event from the preview iframe
 */
export interface FormSubmitEvent {
  /** Form action URL */
  action: string;
  /** Form method */
  method: string;
  /** Form data as key-value pairs */
  data: Record<string, string>;
}

export interface PreviewProps {
  /** HTML content to render in the preview */
  html: string;
  /** Whether to show the viewport controls */
  showControls?: boolean;
  /** Initial viewport size */
  initialViewport?: ViewportSize;
  /** Callback when viewport changes */
  onViewportChange?: (viewport: ViewportSize) => void;
  /** Optional custom title for the preview */
  title?: string;
  /** Callback when a link is clicked */
  onNavigate?: (event: NavigationEvent) => void;
  /** Callback when a form is submitted */
  onFormSubmit?: (event: FormSubmitEvent) => void;
  /** Current page path for display */
  currentPath?: string;
  /** Whether to show navigation controls (back/forward) */
  showNavigation?: boolean;
  /** Callback for back button */
  onBack?: () => void;
  /** Callback for forward button */
  onForward?: () => void;
  /** Whether back navigation is available */
  canGoBack?: boolean;
  /** Whether forward navigation is available */
  canGoForward?: boolean;
  /** CSS selector to highlight in the preview */
  highlightSelector?: string | null;
}

/**
 * Generate the full HTML document with GOV.UK Frontend styling
 */
function generatePreviewDocument(
  html: string,
  title: string = 'Preview',
  interceptNavigation: boolean = false
): string {
  const navigationScript = interceptNavigation
    ? `
    // Intercept link clicks
    document.addEventListener('click', function(e) {
      var target = e.target.closest('a');
      if (target && target.href) {
        e.preventDefault();
        var href = target.getAttribute('href') || '';
        var isExternal = href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:');
        window.parent.postMessage({
          type: 'navigate',
          href: href,
          text: target.textContent.trim(),
          isExternal: isExternal
        }, '*');
      }
    });

    // Intercept form submissions
    document.addEventListener('submit', function(e) {
      e.preventDefault();
      var form = e.target;
      var formData = new FormData(form);
      var data = {};
      formData.forEach(function(value, key) {
        data[key] = value;
      });
      window.parent.postMessage({
        type: 'formSubmit',
        action: form.action || '',
        method: form.method || 'GET',
        data: data
      }, '*');
    });
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en" class="govuk-template">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${title} - GOV.UK</title>
  <link rel="stylesheet" href="/govuk-frontend/govuk-frontend.min.css">
  <style>
    /* Reset and base styles for preview */
    body {
      margin: 0;
      padding: 0;
    }

    /* Preview wrapper for component display */
    .preview-wrapper {
      padding: 20px;
      min-height: 100vh;
      box-sizing: border-box;
    }

    /* Ensure proper GOV.UK body class */
    body.govuk-template__body {
      background-color: #f3f2f1;
    }

    /* Style for full page previews */
    .govuk-width-container {
      max-width: 960px;
      margin: 0 auto;
      padding: 0 15px;
    }

    @media (min-width: 641px) {
      .govuk-width-container {
        padding: 0 30px;
      }
    }

    /* Accessibility highlight styles */
    .a11y-highlight {
      outline: 3px solid #d4351c !important;
      outline-offset: 2px !important;
      background-color: rgba(212, 53, 28, 0.1) !important;
      animation: a11y-pulse 1s ease-in-out 3;
    }

    @keyframes a11y-pulse {
      0%, 100% { outline-color: #d4351c; }
      50% { outline-color: #f47738; }
    }
  </style>
</head>
<body class="govuk-template__body">
  <script>document.body.className += ' js-enabled';</script>

  <div class="preview-wrapper">
    ${html}
  </div>

  <script src="/govuk-frontend/govuk-frontend.min.js"></script>
  <script>
    // Initialize GOV.UK Frontend components
    if (typeof window.GOVUKFrontend !== 'undefined') {
      window.GOVUKFrontend.initAll();
    }
    ${navigationScript}
  </script>
</body>
</html>`;
}

export function Preview({
  html,
  showControls = true,
  initialViewport = 'desktop',
  onViewportChange,
  title = 'Preview',
  onNavigate,
  onFormSubmit,
  currentPath,
  showNavigation = false,
  onBack,
  onForward,
  canGoBack = false,
  canGoForward = false,
  highlightSelector = null,
}: PreviewProps) {
  const [viewport, setViewport] = useState<ViewportSize>(initialViewport);
  const [isLoading, setIsLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const dimensions = VIEWPORT_SIZES[viewport];
  const interceptNavigation = Boolean(onNavigate || onFormSubmit);

  // Highlight element in iframe when highlightSelector changes
  useEffect(() => {
    if (!iframeRef.current || !highlightSelector) return;

    const doc = iframeRef.current.contentDocument;
    if (!doc) return;

    // Remove any existing highlights
    const existingHighlights = doc.querySelectorAll('.a11y-highlight');
    existingHighlights.forEach((el) => el.classList.remove('a11y-highlight'));

    // Find and highlight the element
    try {
      const element = doc.querySelector(highlightSelector);
      if (element) {
        element.classList.add('a11y-highlight');
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch {
      // Invalid selector, ignore
    }
  }, [highlightSelector]);

  // Handle viewport change
  const handleViewportChange = useCallback(
    (newViewport: ViewportSize) => {
      setViewport(newViewport);
      onViewportChange?.(newViewport);
    },
    [onViewportChange]
  );

  // Listen for messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Security: only accept messages from our iframe
      if (event.source !== iframeRef.current?.contentWindow) return;

      const { type, ...data } = event.data || {};

      if (type === 'navigate' && onNavigate) {
        onNavigate({
          href: data.href,
          text: data.text,
          isExternal: data.isExternal,
        });
      }

      if (type === 'formSubmit' && onFormSubmit) {
        onFormSubmit({
          action: data.action,
          method: data.method,
          data: data.data,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onNavigate, onFormSubmit]);

  // Update iframe content when HTML changes
  useEffect(() => {
    if (!iframeRef.current) return;

    setIsLoading(true);

    const iframe = iframeRef.current;
    const doc = iframe.contentDocument || iframe.contentWindow?.document;

    if (doc) {
      const fullDocument = generatePreviewDocument(html, title, interceptNavigation);
      doc.open();
      doc.write(fullDocument);
      doc.close();

      // Wait for iframe to finish loading
      const handleLoad = () => {
        setIsLoading(false);
      };

      iframe.onload = handleLoad;

      // Fallback timeout in case load event doesn't fire
      const timeout = setTimeout(() => {
        setIsLoading(false);
      }, 1000);

      return () => {
        clearTimeout(timeout);
        iframe.onload = null;
      };
    }
  }, [html, title, interceptNavigation]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: '#dee0e2',
        borderRadius: '4px',
        overflow: 'hidden',
      }}
    >
      {/* Viewport Controls */}
      {showControls && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            backgroundColor: '#0b0c0c',
            borderBottom: '1px solid #505a5f',
          }}
        >
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {/* Navigation Controls */}
            {showNavigation && (
              <>
                <button
                  onClick={onBack}
                  disabled={!canGoBack}
                  style={{
                    padding: '6px 10px',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: canGoBack ? '#ffffff' : '#505a5f',
                    backgroundColor: 'transparent',
                    border: '1px solid',
                    borderColor: canGoBack ? '#505a5f' : '#333',
                    borderRadius: '4px',
                    cursor: canGoBack ? 'pointer' : 'not-allowed',
                  }}
                  title="Go back"
                >
                  &larr;
                </button>
                <button
                  onClick={onForward}
                  disabled={!canGoForward}
                  style={{
                    padding: '6px 10px',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: canGoForward ? '#ffffff' : '#505a5f',
                    backgroundColor: 'transparent',
                    border: '1px solid',
                    borderColor: canGoForward ? '#505a5f' : '#333',
                    borderRadius: '4px',
                    cursor: canGoForward ? 'pointer' : 'not-allowed',
                  }}
                  title="Go forward"
                >
                  &rarr;
                </button>

                {/* Path Display */}
                {currentPath && (
                  <span
                    style={{
                      marginLeft: '8px',
                      padding: '4px 8px',
                      fontSize: '12px',
                      color: '#ffffff',
                      backgroundColor: '#333',
                      borderRadius: '4px',
                      fontFamily: 'monospace',
                    }}
                  >
                    {currentPath}
                  </span>
                )}

                <div
                  style={{
                    width: '1px',
                    height: '24px',
                    backgroundColor: '#505a5f',
                    margin: '0 8px',
                  }}
                />
              </>
            )}

            {/* Viewport Size Buttons */}
            {(Object.keys(VIEWPORT_SIZES) as ViewportSize[]).map((size) => (
              <button
                key={size}
                onClick={() => handleViewportChange(size)}
                style={{
                  padding: '6px 12px',
                  fontSize: '14px',
                  fontWeight: viewport === size ? 700 : 400,
                  color: viewport === size ? '#0b0c0c' : '#ffffff',
                  backgroundColor: viewport === size ? '#ffffff' : 'transparent',
                  border: viewport === size ? 'none' : '1px solid #505a5f',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  transition: 'all 0.1s ease',
                }}
                title={VIEWPORT_SIZES[size].label}
              >
                {size.charAt(0).toUpperCase() + size.slice(1)}
              </button>
            ))}
          </div>

          <span
            style={{
              fontSize: '12px',
              color: '#b1b4b6',
            }}
          >
            {dimensions.width} × {dimensions.height}
          </span>
        </div>
      )}

      {/* Preview Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          padding: '20px',
          overflow: 'auto',
          backgroundColor: '#dee0e2',
        }}
      >
        {/* Loading Overlay */}
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              padding: '12px 24px',
              backgroundColor: '#ffffff',
              borderRadius: '4px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              zIndex: 10,
            }}
          >
            <span style={{ color: '#0b0c0c', fontSize: '14px' }}>Loading preview...</span>
          </div>
        )}

        {/* Iframe Container */}
        <div
          style={{
            width: dimensions.width,
            height: dimensions.height,
            backgroundColor: '#ffffff',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            borderRadius: '4px',
            overflow: 'hidden',
            transition: 'width 0.3s ease, height 0.3s ease',
            position: 'relative',
          }}
        >
          <iframe
            ref={iframeRef}
            title={title}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              display: 'block',
            }}
            sandbox="allow-scripts allow-same-origin"
          />
        </div>
      </div>

      {/* Empty State */}
      {!html && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            color: '#505a5f',
          }}
        >
          <p style={{ fontSize: '16px', margin: 0 }}>No preview available</p>
          <p style={{ fontSize: '14px', margin: '8px 0 0' }}>
            Generate a component to see the preview
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Compact preview for inline display
 */
export interface InlinePreviewProps {
  html: string;
  height?: number;
}

export function InlinePreview({ html, height = 200 }: InlinePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!iframeRef.current || !html) return;

    const iframe = iframeRef.current;
    const doc = iframe.contentDocument || iframe.contentWindow?.document;

    if (doc) {
      const fullDocument = generatePreviewDocument(html, 'Inline Preview');
      doc.open();
      doc.write(fullDocument);
      doc.close();
    }
  }, [html]);

  if (!html) return null;

  return (
    <div
      style={{
        border: '1px solid #b1b4b6',
        borderRadius: '4px',
        overflow: 'hidden',
        backgroundColor: '#ffffff',
      }}
    >
      <iframe
        ref={iframeRef}
        title="Inline Preview"
        style={{
          width: '100%',
          height: height,
          border: 'none',
          display: 'block',
        }}
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}

export default Preview;
