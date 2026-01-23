# GOV.UK Design Prototyper

An AI-powered offline prototyping tool for creating GOV.UK Design System prototypes. Works completely offline using local language models.

## Features

- **AI-Powered Generation**: Describe what you want in plain English and get valid GOV.UK HTML
- **Fully Offline**: No internet connection required - uses local LLMs via llama.cpp
- **Live Preview**: See your prototypes rendered with authentic GOV.UK styling
- **Multi-Page Support**: Create complete user journeys with multiple linked pages
- **Accessibility Testing**: Built-in axe-core integration for WCAG 2.1 AA compliance
- **HTML Validation**: Validates GOV.UK class usage with auto-fix suggestions
- **Export Options**: Download as ZIP with all GOV.UK assets, or copy HTML to clipboard

## System Requirements

- **macOS**: 10.15 (Catalina) or later, Apple Silicon (M1/M2/M3) recommended
- **Windows**: Windows 10 or later (64-bit)
- **RAM**: 8GB minimum, 16GB recommended
- **Storage**: 2GB for application + space for model files (4-8GB typical)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Download a Model

The application uses llama.cpp to run local models. Download a GGUF model file:

**Recommended models:**
- [Mistral 7B Instruct Q4](https://huggingface.co/TheBloke/Mistral-7B-Instruct-v0.2-GGUF) - Good balance of speed and quality
- [Llama 2 7B Chat Q4](https://huggingface.co/TheBloke/Llama-2-7B-Chat-GGUF) - Fast, reliable
- [CodeLlama 7B Q4](https://huggingface.co/TheBloke/CodeLlama-7B-Instruct-GGUF) - Better at code generation

Place the model file in a known location (e.g., `~/models/`).

### 3. Run in Development Mode

```bash
npm run tauri dev
```

### 4. Configure the Model

1. Open Settings (gear icon)
2. Select your LLM backend:
   - **llama-server** (bundled): Point to your model file
   - **Ollama**: Use if you have Ollama installed
   - **LM Studio**: Use if you have LM Studio running
3. Save settings

## Usage Guide

### Generating Components

Type natural language prompts to generate GOV.UK HTML:

**Example prompts:**
- "Create a text input for email address with validation error"
- "Make a green success panel saying 'Application submitted'"
- "Build a radios component for selecting your nationality"
- "Create a summary list showing name, address, and date of birth"

### Multi-Page Prototypes

1. Use the **Pages** sidebar to create new pages
2. Add links between pages in your HTML
3. Click links in the preview to navigate
4. Use back/forward buttons for navigation history

### Accessibility Testing

1. Click **Run Tests** in the Accessibility panel
2. Review issues grouped by severity (critical, serious, moderate, minor)
3. Click issues to highlight affected elements in the preview
4. Follow WCAG links for remediation guidance

### HTML Validation

The validation panel shows:
- GOV.UK class usage statistics
- Invalid or misspelled class names
- Auto-fix suggestions for common issues

Click **Auto-fix** to automatically correct:
- Class name typos (e.g., `govuk-buton` → `govuk-button`)
- Missing button type attributes
- Duplicate class names
- Missing alt attributes on images

### Exporting

- **Save Project**: Save your prototype as a `.govuk-project.json` file
- **Download ZIP**: Get a complete package with HTML pages and GOV.UK assets
- **Copy HTML**: Copy HTML to clipboard for use in other tools

## Development

### Project Structure

```
seoul/
├── src/                    # Frontend React application
│   ├── components/         # React components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utility libraries
│   ├── types/              # TypeScript type definitions
│   └── test/               # Test setup
├── src-tauri/              # Tauri/Rust backend
│   ├── src/                # Rust source code
│   │   ├── lib.rs          # Main Tauri commands
│   │   ├── llm.rs          # LLM backend integration
│   │   ├── rag.rs          # RAG system for components
│   │   ├── validator.rs    # HTML validation
│   │   └── prompt.rs       # Prompt templates
│   └── resources/          # Bundled resources
│       └── govuk-components/  # Component documentation
└── public/                 # Static assets
    └── govuk-frontend/     # GOV.UK Frontend CSS/JS
```

### Running Tests

```bash
# Run all tests
npm test

# Run tests once
npm run test:run

# Run with coverage
npm run test:coverage
```

### Building for Production

```bash
# Build frontend
npm run build

# Build Tauri application
npm run tauri build
```

Built applications are output to:
- macOS: `src-tauri/target/release/bundle/dmg/`
- Windows: `src-tauri/target/release/bundle/msi/`

## Architecture

### Frontend (React + TypeScript)

- **React 18** with hooks for state management
- **GOV.UK Frontend** for authentic styling
- **axe-core** for accessibility testing
- **Vitest** for unit testing

### Backend (Tauri + Rust)

- **Tauri 2.0** for desktop application framework
- **llama.cpp** via sidecar for local LLM inference
- **RAG system** with GOV.UK component documentation
- **Validation engine** with Levenshtein-based typo detection

### LLM Integration

Supports multiple backends:
1. **llama-server** (bundled): Uses bundled llama.cpp binaries
2. **Ollama**: Connects to local Ollama instance
3. **LM Studio**: Connects to LM Studio API

## License

MIT License - see LICENSE file for details.

## Acknowledgements

- [GOV.UK Design System](https://design-system.service.gov.uk/) for the component library
- [llama.cpp](https://github.com/ggerganov/llama.cpp) for local LLM inference
- [Tauri](https://tauri.app/) for the desktop application framework
- [axe-core](https://github.com/dequelabs/axe-core) for accessibility testing

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting pull requests.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
