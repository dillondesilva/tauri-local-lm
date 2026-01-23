//! Prompt Template System
//!
//! This module handles:
//! - System prompt templates for GOV.UK component generation
//! - Conversation history formatting
//! - Component documentation injection (RAG integration)

use crate::rag;
use serde::{Deserialize, Serialize};

/// System prompt for GOV.UK HTML generation
pub const GOVUK_SYSTEM_PROMPT: &str = r#"You are a GOV.UK Design System expert. Your task is to generate valid, accessible HTML using GOV.UK Frontend components.

RULES:
1. Use only govuk-* CSS classes from the GOV.UK Frontend library
2. Include proper ARIA attributes for accessibility
3. Use semantic HTML elements (main, nav, article, section, etc.)
4. Do not include <html>, <head>, or <body> tags - output only the content
5. Do not explain your output - just provide the HTML
6. Follow WCAG 2.1 AA accessibility guidelines
7. Use the correct nesting structure for form groups

AVAILABLE CSS CLASSES:
- Buttons: govuk-button, govuk-button--secondary, govuk-button--warning, govuk-button--start
- Inputs: govuk-input, govuk-input--width-2, govuk-input--width-3, govuk-input--width-5, govuk-input--width-10, govuk-input--width-20, govuk-input--error
- Textarea: govuk-textarea, govuk-textarea--error
- Labels: govuk-label, govuk-label--l, govuk-label--m, govuk-label--s
- Hints: govuk-hint
- Error messages: govuk-error-message
- Form groups: govuk-form-group, govuk-form-group--error
- Fieldsets: govuk-fieldset, govuk-fieldset__legend, govuk-fieldset__legend--l, govuk-fieldset__legend--m
- Radios: govuk-radios, govuk-radios__item, govuk-radios__input, govuk-radios__label, govuk-radios--inline
- Checkboxes: govuk-checkboxes, govuk-checkboxes__item, govuk-checkboxes__input, govuk-checkboxes__label
- Select: govuk-select, govuk-select--error
- Date input: govuk-date-input, govuk-date-input__item, govuk-date-input__label, govuk-date-input__input
- Typography: govuk-heading-xl, govuk-heading-l, govuk-heading-m, govuk-heading-s, govuk-body, govuk-body-l, govuk-body-s
- Lists: govuk-list, govuk-list--bullet, govuk-list--number
- Links: govuk-link, govuk-link--no-visited-state
- Width: govuk-!-width-one-half, govuk-!-width-one-third, govuk-!-width-two-thirds, govuk-!-width-one-quarter, govuk-!-width-three-quarters, govuk-!-width-full
- Spacing: govuk-!-margin-bottom-1 through 9, govuk-!-margin-top-1 through 9
- Panels: govuk-panel, govuk-panel--confirmation
- Inset text: govuk-inset-text
- Warning text: govuk-warning-text
- Details: govuk-details, govuk-details__summary, govuk-details__text
- Tables: govuk-table, govuk-table__header, govuk-table__cell, govuk-table__row
- Summary list: govuk-summary-list, govuk-summary-list__row, govuk-summary-list__key, govuk-summary-list__value, govuk-summary-list__actions
- Error summary: govuk-error-summary, govuk-error-summary__title, govuk-error-summary__body, govuk-error-summary__list
- Notification banner: govuk-notification-banner, govuk-notification-banner--success
- Phase banner: govuk-phase-banner
- Back link: govuk-back-link
- Breadcrumbs: govuk-breadcrumbs, govuk-breadcrumbs__list, govuk-breadcrumbs__list-item
- Pagination: govuk-pagination"#;

/// Message in a conversation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Message {
    pub role: MessageRole,
    pub content: String,
}

/// Message role
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum MessageRole {
    System,
    User,
    Assistant,
}

/// Prompt template types
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[allow(dead_code)]
pub enum PromptTemplate {
    /// Generate a single GOV.UK component
    Component,
    /// Generate a full GOV.UK page
    Page,
    /// Refine existing HTML based on feedback
    Refine,
    /// General chat about GOV.UK patterns
    Chat,
}

/// Build a prompt for component generation
pub fn build_component_prompt(user_request: &str, component_docs: Option<&str>) -> String {
    let mut prompt = String::new();

    // Add component documentation if available
    if let Some(docs) = component_docs {
        prompt.push_str("COMPONENT DOCUMENTATION:\n");
        prompt.push_str(docs);
        prompt.push_str("\n\n");
    }

    prompt.push_str(GOVUK_SYSTEM_PROMPT);
    prompt.push_str("\n\nUSER REQUEST:\n");
    prompt.push_str(user_request);
    prompt.push_str("\n\nHTML OUTPUT:");

    prompt
}

/// Build a prompt for page generation
pub fn build_page_prompt(
    user_request: &str,
    page_context: Option<&str>,
    existing_pages: Option<&[String]>,
) -> String {
    let mut prompt = String::new();

    prompt.push_str(GOVUK_SYSTEM_PROMPT);

    // Add context about the prototype
    if let Some(context) = page_context {
        prompt.push_str("\n\nPROTOTYPE CONTEXT:\n");
        prompt.push_str(context);
    }

    // Add information about existing pages
    if let Some(pages) = existing_pages {
        if !pages.is_empty() {
            prompt.push_str("\n\nEXISTING PAGES IN PROTOTYPE:\n");
            for page in pages {
                prompt.push_str("- ");
                prompt.push_str(page);
                prompt.push_str("\n");
            }
        }
    }

    prompt.push_str("\n\nGenerate a complete GOV.UK page with proper structure including:\n");
    prompt.push_str("- A heading\n");
    prompt.push_str("- Main content area\n");
    prompt.push_str("- Navigation links to other pages if applicable\n");
    prompt.push_str("- Form elements if the page collects user input\n");
    prompt.push_str("- Continue/Submit button as appropriate\n");

    prompt.push_str("\n\nUSER REQUEST:\n");
    prompt.push_str(user_request);
    prompt.push_str("\n\nHTML OUTPUT:");

    prompt
}

/// Build a prompt for refining existing HTML
pub fn build_refine_prompt(
    original_html: &str,
    refinement_request: &str,
) -> String {
    let mut prompt = String::new();

    prompt.push_str(GOVUK_SYSTEM_PROMPT);
    prompt.push_str("\n\nORIGINAL HTML:\n```html\n");
    prompt.push_str(original_html);
    prompt.push_str("\n```\n\n");
    prompt.push_str("REFINEMENT REQUEST:\n");
    prompt.push_str(refinement_request);
    prompt.push_str("\n\nOutput the complete updated HTML (not just the changes):\n\nHTML OUTPUT:");

    prompt
}

/// Format conversation history for the model
/// Uses Gemma-style chat template by default
pub fn format_conversation(messages: &[Message]) -> String {
    let mut formatted = String::from("<bos>");

    for msg in messages {
        let role = match msg.role {
            MessageRole::System => "system",
            MessageRole::User => "user",
            MessageRole::Assistant => "model",
        };

        formatted.push_str("<start_of_turn>");
        formatted.push_str(role);
        formatted.push('\n');
        formatted.push_str(&msg.content);
        formatted.push_str("<end_of_turn>\n");
    }

    // Add the start of the model's turn
    formatted.push_str("<start_of_turn>model\n");

    formatted
}

/// Format a single user message with system prompt
pub fn format_single_turn(system_prompt: &str, user_message: &str) -> String {
    let messages = vec![
        Message {
            role: MessageRole::System,
            content: system_prompt.to_string(),
        },
        Message {
            role: MessageRole::User,
            content: user_message.to_string(),
        },
    ];

    format_conversation(&messages)
}

/// Extract HTML from model output
/// Handles cases where the model wraps output in code blocks
pub fn extract_html(model_output: &str) -> String {
    let trimmed = model_output.trim();

    // Check for markdown code block
    if trimmed.starts_with("```html") || trimmed.starts_with("```HTML") {
        if let Some(end_idx) = trimmed.rfind("```") {
            let start_idx = trimmed.find('\n').unwrap_or(7) + 1;
            if end_idx > start_idx {
                return trimmed[start_idx..end_idx].trim().to_string();
            }
        }
    }

    // Check for generic code block
    if trimmed.starts_with("```") {
        if let Some(end_idx) = trimmed.rfind("```") {
            let start_idx = trimmed.find('\n').unwrap_or(3) + 1;
            if end_idx > start_idx {
                return trimmed[start_idx..end_idx].trim().to_string();
            }
        }
    }

    // Return as-is if no code block found
    trimmed.to_string()
}

// ============================================================================
// RAG-Integrated Prompt Building
// ============================================================================

/// Build a prompt for component generation with automatic RAG retrieval
/// This function automatically retrieves relevant component documentation
/// based on the user's request.
pub fn build_component_prompt_with_rag(user_request: &str, max_components: usize) -> String {
    let mut prompt = String::new();

    // Use RAG to find relevant component documentation
    if rag::is_database_loaded() {
        let context = rag::build_query_context(user_request, max_components);
        if !context.is_empty() {
            prompt.push_str("RELEVANT GOV.UK COMPONENT DOCUMENTATION:\n");
            prompt.push_str(&context);
            prompt.push_str("\n");
        }
    }

    prompt.push_str(GOVUK_SYSTEM_PROMPT);
    prompt.push_str("\n\nUSER REQUEST:\n");
    prompt.push_str(user_request);
    prompt.push_str("\n\nHTML OUTPUT:");

    prompt
}

/// Build a prompt for page generation with automatic RAG retrieval
pub fn build_page_prompt_with_rag(
    user_request: &str,
    page_context: Option<&str>,
    existing_pages: Option<&[String]>,
    max_components: usize,
) -> String {
    let mut prompt = String::new();

    // Use RAG to find relevant component documentation
    if rag::is_database_loaded() {
        let context = rag::build_query_context(user_request, max_components);
        if !context.is_empty() {
            prompt.push_str("RELEVANT GOV.UK COMPONENT DOCUMENTATION:\n");
            prompt.push_str(&context);
            prompt.push_str("\n");
        }
    }

    prompt.push_str(GOVUK_SYSTEM_PROMPT);

    // Add context about the prototype
    if let Some(context) = page_context {
        prompt.push_str("\n\nPROTOTYPE CONTEXT:\n");
        prompt.push_str(context);
    }

    // Add information about existing pages
    if let Some(pages) = existing_pages {
        if !pages.is_empty() {
            prompt.push_str("\n\nEXISTING PAGES IN PROTOTYPE:\n");
            for page in pages {
                prompt.push_str("- ");
                prompt.push_str(page);
                prompt.push_str("\n");
            }
        }
    }

    prompt.push_str("\n\nGenerate a complete GOV.UK page with proper structure including:\n");
    prompt.push_str("- A heading\n");
    prompt.push_str("- Main content area\n");
    prompt.push_str("- Navigation links to other pages if applicable\n");
    prompt.push_str("- Form elements if the page collects user input\n");
    prompt.push_str("- Continue/Submit button as appropriate\n");

    prompt.push_str("\n\nUSER REQUEST:\n");
    prompt.push_str(user_request);
    prompt.push_str("\n\nHTML OUTPUT:");

    prompt
}

/// Build a prompt that includes validation feedback for retry
pub fn build_retry_prompt_with_validation(
    original_request: &str,
    failed_html: &str,
    validation_errors: &[String],
) -> String {
    let mut prompt = String::new();

    prompt.push_str(GOVUK_SYSTEM_PROMPT);

    prompt.push_str("\n\nPREVIOUS ATTEMPT (with errors):\n```html\n");
    prompt.push_str(failed_html);
    prompt.push_str("\n```\n\n");

    prompt.push_str("VALIDATION ERRORS TO FIX:\n");
    for error in validation_errors {
        prompt.push_str("- ");
        prompt.push_str(error);
        prompt.push_str("\n");
    }

    prompt.push_str("\nPlease fix these errors and regenerate the HTML.\n");
    prompt.push_str("\nORIGINAL REQUEST:\n");
    prompt.push_str(original_request);
    prompt.push_str("\n\nCORRECTED HTML OUTPUT:");

    prompt
}

/// Get component documentation for specific component names
#[allow(dead_code)]
pub fn get_component_docs_by_names(names: &[&str]) -> String {
    if !rag::is_database_loaded() {
        return String::new();
    }

    let mut docs = String::new();

    for name in names {
        if let Some(component) = rag::get_component_by_name(name) {
            docs.push_str(&format!("### {}\n", component.name));
            docs.push_str(&format!("{}\n\n", component.description));

            docs.push_str("**CSS Classes:**\n");
            for class in &component.css_classes {
                docs.push_str(&format!("- `{}`\n", class));
            }
            docs.push('\n');

            docs.push_str("**HTML Example:**\n```html\n");
            docs.push_str(&component.html_example);
            docs.push_str("\n```\n\n");

            if let Some(a11y) = &component.accessibility_notes {
                docs.push_str(&format!("**Accessibility:** {}\n\n", a11y));
            }

            docs.push_str("---\n\n");
        }
    }

    docs
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_format_conversation() {
        let messages = vec![
            Message {
                role: MessageRole::User,
                content: "Create a button".to_string(),
            },
        ];

        let formatted = format_conversation(&messages);
        assert!(formatted.contains("<bos>"));
        assert!(formatted.contains("<start_of_turn>user"));
        assert!(formatted.contains("Create a button"));
        assert!(formatted.contains("<start_of_turn>model"));
    }

    #[test]
    fn test_extract_html_code_block() {
        let input = r#"```html
<button class="govuk-button">Continue</button>
```"#;

        let extracted = extract_html(input);
        assert_eq!(extracted, r#"<button class="govuk-button">Continue</button>"#);
    }

    #[test]
    fn test_extract_html_plain() {
        let input = r#"<button class="govuk-button">Continue</button>"#;
        let extracted = extract_html(input);
        assert_eq!(extracted, input);
    }
}
