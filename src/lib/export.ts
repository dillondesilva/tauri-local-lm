/**
 * Export Service
 *
 * Handles project file save/load and ZIP export functionality.
 * Uses browser-native file APIs for cross-platform compatibility.
 */

import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { Project, Page } from '../types/project';

/**
 * Project file format version
 */
const PROJECT_VERSION = 1;

/**
 * Project file extension
 */
const PROJECT_EXTENSION = '.govuk-project.json';

/**
 * Project file data structure
 */
export interface ProjectFile {
  version: number;
  exportedAt: number;
  project: Project;
}

/**
 * Export result
 */
export interface ExportResult {
  success: boolean;
  filename?: string;
  error?: string;
}

/**
 * Generate GOV.UK HTML document wrapper
 */
function generateHtmlDocument(page: Page, projectName: string): string {
  return `<!DOCTYPE html>
<html lang="en" class="govuk-template">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${page.name} - ${projectName} - GOV.UK</title>
  <link rel="stylesheet" href="assets/govuk-frontend.min.css">
</head>
<body class="govuk-template__body">
  <script>document.body.className += ' js-enabled';</script>

  <a href="#main-content" class="govuk-skip-link" data-module="govuk-skip-link">Skip to main content</a>

  <header class="govuk-header" role="banner" data-module="govuk-header">
    <div class="govuk-header__container govuk-width-container">
      <div class="govuk-header__logo">
        <a href="/" class="govuk-header__link govuk-header__link--homepage">
          <span class="govuk-header__logotype">
            <svg aria-hidden="true" focusable="false" class="govuk-header__logotype-crown" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 30" height="30" width="32">
              <path fill="currentColor" fill-rule="evenodd" d="M22.6 10.4c-1 .4-2-.1-2.4-1-.4-.9.1-2 1-2.4.9-.4 2 .1 2.4 1s-.1 2-1 2.4m-5.9 6.7c-.9.4-2-.1-2.4-1-.4-.9.1-2 1-2.4.9-.4 2 .1 2.4 1s-.1 2-1 2.4m10.8-3.7c-1 .4-2-.1-2.4-1-.4-.9.1-2 1-2.4.9-.4 2 .1 2.4 1s0 2-1 2.4m3.3 4.8c-1 .4-2-.1-2.4-1-.4-.9.1-2 1-2.4.9-.4 2 .1 2.4 1s-.1 2-1 2.4M17 4.7l2.3 1.2V2.5l-2.3.7-.2-.2.9-3h-3.4l.9 3-.2.2c-.1.1-2.3-.7-2.3-.7v3.4L15 4.7c.1.1.1.2.2.2l-1.3 4c-.1.2-.1.4-.1.6 0 1.1.8 2 1.9 2.2h.7c1-.2 1.9-1.1 1.9-2.1 0-.2 0-.4-.1-.6l-1.3-4c-.1-.2 0-.2.1-.3m-7.6 5.7c.9.4 2-.1 2.4-1 .4-.9-.1-2-1-2.4-.9-.4-2 .1-2.4 1s0 2 1 2.4m-5 3c.9.4 2-.1 2.4-1 .4-.9-.1-2-1-2.4-.9-.4-2 .1-2.4 1s.1 2 1 2.4m-3.2 4.8c.9.4 2-.1 2.4-1 .4-.9-.1-2-1-2.4-.9-.4-2 .1-2.4 1s0 2 1 2.4m14.8 11c4.4 0 8.6.3 12.3.8 1.1-4.5 2.4-7 3.7-8.8l-2.5-.9c.2 1.3.3 1.9 0 2.7-.4-.4-.8-1.1-1.1-2.3l-1.2 4c.7-.5 1.3-.8 2-.9-1.1 2.5-2.6 3.1-3.5 3-1.1-.2-1.7-1.2-1.5-2.1.3-1.2 1.5-1.5 2.1-.1 1.1-2.3-.8-3-2-2.3 1.9-1.9 2.1-3.5.6-5.6-2.1 1.6-2.1 3.2-1.2 5.5-1.2-1.4-3.2-.6-2.5 1.6.9-1.4 2.1-.5 1.9.8-.2 1.1-1.7 2.1-3.5 1.9-2.7-.2-2.9-2.1-2.9-3.6.7-.1 1.9.5 2.9 1.9l.4-4.3c-1.1 1.1-2.1 1.4-3.2 1.4.4-1.2 2.1-3 2.1-3h-5.4s1.7 1.9 2.1 3c-1.1 0-2.1-.2-3.2-1.4l.4 4.3c1-1.4 2.2-2 2.9-1.9-.1 1.5-.2 3.4-2.9 3.6-1.9.2-3.4-.8-3.5-1.9-.2-1.3 1-2.2 1.9-.8.7-2.3-1.2-3-2.5-1.6.9-2.2.9-3.9-1.2-5.5-1.5 2-1.3 3.7.6 5.6-1.2-.7-3.1 0-2 2.3.6-1.4 1.8-1.1 2.1.1.2.9-.3 1.9-1.5 2.1-.9.2-2.4-.5-3.5-3 .6.1 1.3.4 2 .9l-1.2-4c-.3 1.1-.7 1.9-1.1 2.3-.3-.8-.2-1.4 0-2.7l-2.9.9C1.3 23 2.6 25.5 3.7 30c3.7-.5 7.9-.8 12.3-.8"></path>
            </svg>
            <span class="govuk-header__logotype-text">GOV.UK</span>
          </span>
        </a>
      </div>
      <div class="govuk-header__content">
        <a href="/" class="govuk-header__link govuk-header__service-name">
          ${projectName}
        </a>
      </div>
    </div>
  </header>

  <div class="govuk-width-container">
    <main class="govuk-main-wrapper" id="main-content" role="main">
      ${page.html}
    </main>
  </div>

  <footer class="govuk-footer" role="contentinfo">
    <div class="govuk-width-container">
      <div class="govuk-footer__meta">
        <div class="govuk-footer__meta-item govuk-footer__meta-item--grow">
          <span class="govuk-footer__licence-description">
            Prototype created with GOV.UK AI Offline Prototyping Tool
          </span>
        </div>
      </div>
    </div>
  </footer>

  <script src="assets/govuk-frontend.min.js"></script>
  <script>
    if (typeof window.GOVUKFrontend !== 'undefined') {
      window.GOVUKFrontend.initAll();
    }
  </script>
</body>
</html>`;
}

/**
 * Generate a simple index page listing all pages
 */
function generateIndexPage(project: Project, pages: Page[]): string {
  const pageLinks = pages
    .map(page => `<li><a href="${page.path}.html" class="govuk-link">${page.name}</a></li>`)
    .join('\n          ');

  return `<!DOCTYPE html>
<html lang="en" class="govuk-template">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${project.name} - GOV.UK Prototype</title>
  <link rel="stylesheet" href="assets/govuk-frontend.min.css">
</head>
<body class="govuk-template__body">
  <script>document.body.className += ' js-enabled';</script>

  <header class="govuk-header" role="banner" data-module="govuk-header">
    <div class="govuk-header__container govuk-width-container">
      <div class="govuk-header__logo">
        <a href="/" class="govuk-header__link govuk-header__link--homepage">
          <span class="govuk-header__logotype">
            <span class="govuk-header__logotype-text">GOV.UK</span>
          </span>
        </a>
      </div>
      <div class="govuk-header__content">
        <a href="/" class="govuk-header__link govuk-header__service-name">
          ${project.name}
        </a>
      </div>
    </div>
  </header>

  <div class="govuk-width-container">
    <main class="govuk-main-wrapper" id="main-content" role="main">
      <h1 class="govuk-heading-xl">${project.name}</h1>

      <p class="govuk-body-l">
        This prototype was created with the GOV.UK AI Offline Prototyping Tool.
      </p>

      <h2 class="govuk-heading-m">Pages in this prototype</h2>
      <ul class="govuk-list govuk-list--bullet">
          ${pageLinks}
      </ul>

      <p class="govuk-body govuk-!-margin-top-6">
        <small class="govuk-body-s">
          Exported: ${new Date().toLocaleString()}
        </small>
      </p>
    </main>
  </div>

  <script src="assets/govuk-frontend.min.js"></script>
  <script>
    if (typeof window.GOVUKFrontend !== 'undefined') {
      window.GOVUKFrontend.initAll();
    }
  </script>
</body>
</html>`;
}

/**
 * Save project to a JSON file
 */
export function saveProjectToFile(project: Project): ExportResult {
  try {
    const projectFile: ProjectFile = {
      version: PROJECT_VERSION,
      exportedAt: Date.now(),
      project,
    };

    const json = JSON.stringify(projectFile, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const filename = `${project.name.replace(/[^a-zA-Z0-9-_]/g, '-')}${PROJECT_EXTENSION}`;

    saveAs(blob, filename);

    return {
      success: true,
      filename,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save project',
    };
  }
}

/**
 * Load project from a JSON file
 */
export function loadProjectFromFile(file: File): Promise<Project> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const projectFile: ProjectFile = JSON.parse(content);

        // Version check
        if (projectFile.version !== PROJECT_VERSION) {
          console.warn(`Project file version mismatch: ${projectFile.version} vs ${PROJECT_VERSION}`);
        }

        resolve(projectFile.project);
      } catch (error) {
        reject(new Error('Invalid project file format'));
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsText(file);
  });
}

/**
 * Export project as a ZIP file with all pages and GOV.UK assets
 */
export async function exportProjectAsZip(project: Project): Promise<ExportResult> {
  try {
    const zip = new JSZip();
    const pages = Object.values(project.pages);

    // Add index page
    zip.file('index.html', generateIndexPage(project, pages));

    // Add each page as an HTML file
    for (const page of pages) {
      const filename = `${page.path.replace(/^\//, '') || 'home'}.html`;
      zip.file(filename, generateHtmlDocument(page, project.name));
    }

    // Add GOV.UK Frontend assets
    // Note: These need to be fetched from the public folder
    const assetsFolder = zip.folder('assets');

    try {
      // Fetch CSS
      const cssResponse = await fetch('/govuk-frontend/govuk-frontend.min.css');
      if (cssResponse.ok) {
        const css = await cssResponse.text();
        assetsFolder?.file('govuk-frontend.min.css', css);
      }

      // Fetch JS
      const jsResponse = await fetch('/govuk-frontend/govuk-frontend.min.js');
      if (jsResponse.ok) {
        const js = await jsResponse.text();
        assetsFolder?.file('govuk-frontend.min.js', js);
      }

      // Fetch fonts (common GOV.UK fonts)
      const fontFiles = [
        'assets/fonts/light-94a07e06a1-v2.woff2',
        'assets/fonts/bold-b542beb274-v2.woff2',
      ];

      for (const fontPath of fontFiles) {
        try {
          const fontResponse = await fetch(`/govuk-frontend/${fontPath}`);
          if (fontResponse.ok) {
            const fontBlob = await fontResponse.blob();
            assetsFolder?.file(fontPath, fontBlob);
          }
        } catch {
          // Font fetch failed, continue
        }
      }
    } catch {
      // Asset fetch failed, continue with pages only
      console.warn('Could not fetch GOV.UK Frontend assets for ZIP export');
    }

    // Add README
    zip.file('README.md', `# ${project.name}

This prototype was created with the GOV.UK AI Offline Prototyping Tool.

## Pages

${pages.map(p => `- [${p.name}](${p.path.replace(/^\//, '') || 'home'}.html)`).join('\n')}

## Usage

1. Open \`index.html\` in a web browser to view the prototype
2. Navigate between pages using the links
3. All GOV.UK Frontend styling is included in the \`assets\` folder

## Created

${new Date().toLocaleString()}
`);

    // Generate ZIP blob
    const blob = await zip.generateAsync({ type: 'blob' });
    const filename = `${project.name.replace(/[^a-zA-Z0-9-_]/g, '-')}-prototype.zip`;

    saveAs(blob, filename);

    return {
      success: true,
      filename,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to export ZIP',
    };
  }
}

/**
 * Copy HTML to clipboard
 */
export async function copyHtmlToClipboard(html: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(html);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copy all pages as a combined HTML document
 */
export async function copyAllPagesHtml(project: Project): Promise<boolean> {
  const pages = Object.values(project.pages);
  const combinedHtml = pages
    .map(page => `<!-- Page: ${page.name} (${page.path}) -->\n${page.html}`)
    .join('\n\n');

  return copyHtmlToClipboard(combinedHtml);
}
