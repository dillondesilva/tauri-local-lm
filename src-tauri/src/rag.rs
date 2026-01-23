/**
 * RAG Module - Retrieval-Augmented Generation for GOV.UK Components
 *
 * This module loads GOV.UK component documentation and provides
 * keyword-based retrieval to inject relevant docs into prompts.
 */

use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::RwLock;

// ============================================================================
// Types
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComponentDoc {
    pub name: String,
    pub description: String,
    pub keywords: Vec<String>,
    pub css_classes: Vec<String>,
    pub html_example: String,
    pub accessibility_notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TypographyDoc {
    #[serde(rename = "type")]
    pub doc_type: String,
    pub classes: Vec<String>,
    pub usage: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayoutDoc {
    #[serde(rename = "type")]
    pub doc_type: String,
    pub classes: Vec<String>,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpacingDoc {
    #[serde(rename = "type")]
    pub doc_type: String,
    pub pattern: String,
    pub values: Vec<i32>,
    pub examples: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UtilityDoc {
    #[serde(rename = "type")]
    pub doc_type: String,
    pub classes: Vec<String>,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComponentDatabase {
    pub version: String,
    pub components: Vec<ComponentDoc>,
    pub typography: Vec<TypographyDoc>,
    pub layout: Vec<LayoutDoc>,
    pub spacing: Vec<SpacingDoc>,
    pub utilities: Vec<UtilityDoc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RetrievalResult {
    pub component: ComponentDoc,
    pub relevance_score: f32,
}

// ============================================================================
// Global State
// ============================================================================

static COMPONENT_DB: Lazy<RwLock<Option<ComponentDatabase>>> = Lazy::new(|| RwLock::new(None));

// ============================================================================
// Loading Functions
// ============================================================================

/// Load the component database from the bundled JSON file
pub fn load_component_database(json_content: &str) -> Result<(), String> {
    let db: ComponentDatabase = serde_json::from_str(json_content)
        .map_err(|e| format!("Failed to parse component database: {}", e))?;

    let mut lock = COMPONENT_DB.write().map_err(|e| format!("Lock error: {}", e))?;
    *lock = Some(db);

    Ok(())
}

/// Check if the database is loaded
pub fn is_database_loaded() -> bool {
    COMPONENT_DB
        .read()
        .map(|lock| lock.is_some())
        .unwrap_or(false)
}

/// Get the database version
#[allow(dead_code)]
pub fn get_database_version() -> Option<String> {
    COMPONENT_DB
        .read()
        .ok()
        .and_then(|lock| lock.as_ref().map(|db| db.version.clone()))
}

// ============================================================================
// Retrieval Functions
// ============================================================================

/// Find relevant components based on a user query
pub fn find_relevant_components(query: &str, max_results: usize) -> Vec<RetrievalResult> {
    let lock = match COMPONENT_DB.read() {
        Ok(l) => l,
        Err(_) => return vec![],
    };

    let db = match lock.as_ref() {
        Some(d) => d,
        None => return vec![],
    };

    let query_lower = query.to_lowercase();
    let query_words: Vec<&str> = query_lower.split_whitespace().collect();

    let mut results: Vec<RetrievalResult> = db
        .components
        .iter()
        .filter_map(|component| {
            let score = calculate_relevance(component, &query_lower, &query_words);
            if score > 0.0 {
                Some(RetrievalResult {
                    component: component.clone(),
                    relevance_score: score,
                })
            } else {
                None
            }
        })
        .collect();

    // Sort by relevance score (descending)
    results.sort_by(|a, b| b.relevance_score.partial_cmp(&a.relevance_score).unwrap());

    // Limit results
    results.truncate(max_results);

    results
}

/// Calculate relevance score for a component based on query
fn calculate_relevance(component: &ComponentDoc, query_lower: &str, query_words: &[&str]) -> f32 {
    let mut score = 0.0;

    // Check component name (high weight)
    let name_lower = component.name.to_lowercase();
    if query_lower.contains(&name_lower) || name_lower.contains(query_lower) {
        score += 10.0;
    }

    // Check keywords (medium weight)
    for keyword in &component.keywords {
        let keyword_lower = keyword.to_lowercase();
        if query_lower.contains(&keyword_lower) {
            score += 5.0;
        }
        for word in query_words {
            if keyword_lower.contains(word) || word.contains(&keyword_lower.as_str()) {
                score += 2.0;
            }
        }
    }

    // Check description (low weight)
    let desc_lower = component.description.to_lowercase();
    for word in query_words {
        if word.len() > 2 && desc_lower.contains(word) {
            score += 1.0;
        }
    }

    score
}

/// Get a single component by name
pub fn get_component_by_name(name: &str) -> Option<ComponentDoc> {
    let lock = COMPONENT_DB.read().ok()?;
    let db = lock.as_ref()?;

    let name_lower = name.to_lowercase();
    db.components
        .iter()
        .find(|c| c.name.to_lowercase() == name_lower)
        .cloned()
}

/// Get all component names
pub fn get_all_component_names() -> Vec<String> {
    let lock = match COMPONENT_DB.read() {
        Ok(l) => l,
        Err(_) => return vec![],
    };

    match lock.as_ref() {
        Some(db) => db.components.iter().map(|c| c.name.clone()).collect(),
        None => vec![],
    }
}

// ============================================================================
// Documentation Formatting
// ============================================================================

/// Format component documentation for injection into prompts
pub fn format_component_docs(components: &[RetrievalResult]) -> String {
    if components.is_empty() {
        return String::new();
    }

    let mut output = String::from("## Relevant GOV.UK Components\n\n");

    for result in components {
        let comp = &result.component;

        output.push_str(&format!("### {}\n", comp.name));
        output.push_str(&format!("{}\n\n", comp.description));

        output.push_str("**CSS Classes:**\n");
        for class in &comp.css_classes {
            output.push_str(&format!("- `{}`\n", class));
        }
        output.push('\n');

        output.push_str("**HTML Example:**\n```html\n");
        output.push_str(&comp.html_example);
        output.push_str("\n```\n\n");

        if let Some(a11y) = &comp.accessibility_notes {
            output.push_str(&format!("**Accessibility:** {}\n\n", a11y));
        }

        output.push_str("---\n\n");
    }

    output
}

/// Format typography documentation
pub fn format_typography_docs() -> String {
    let lock = match COMPONENT_DB.read() {
        Ok(l) => l,
        Err(_) => return String::new(),
    };

    let db = match lock.as_ref() {
        Some(d) => d,
        None => return String::new(),
    };

    let mut output = String::from("## Typography Classes\n\n");

    for typo in &db.typography {
        output.push_str(&format!("**{}:** ", typo.doc_type));
        output.push_str(&typo.classes.join(", "));
        output.push_str(&format!("\nUsage: {}\n\n", typo.usage));
    }

    output
}

/// Format layout documentation
pub fn format_layout_docs() -> String {
    let lock = match COMPONENT_DB.read() {
        Ok(l) => l,
        Err(_) => return String::new(),
    };

    let db = match lock.as_ref() {
        Some(d) => d,
        None => return String::new(),
    };

    let mut output = String::from("## Layout Classes\n\n");

    for layout in &db.layout {
        output.push_str(&format!("**{}:** ", layout.doc_type));
        output.push_str(&layout.classes.join(", "));
        output.push_str(&format!("\n{}\n\n", layout.description));
    }

    output
}

/// Build a comprehensive context for a user query
pub fn build_query_context(query: &str, max_components: usize) -> String {
    let mut context = String::new();

    // Find relevant components
    let components = find_relevant_components(query, max_components);
    if !components.is_empty() {
        context.push_str(&format_component_docs(&components));
    }

    // Check if query mentions layout/grid
    let query_lower = query.to_lowercase();
    if query_lower.contains("layout")
        || query_lower.contains("grid")
        || query_lower.contains("column")
        || query_lower.contains("page")
    {
        context.push_str(&format_layout_docs());
    }

    // Check if query mentions typography
    if query_lower.contains("heading")
        || query_lower.contains("text")
        || query_lower.contains("font")
        || query_lower.contains("caption")
    {
        context.push_str(&format_typography_docs());
    }

    context
}

// ============================================================================
// CSS Class Validation Support
// ============================================================================

/// Extract all valid CSS classes from the database
#[allow(dead_code)]
pub fn get_all_valid_classes() -> Vec<String> {
    let lock = match COMPONENT_DB.read() {
        Ok(l) => l,
        Err(_) => return vec![],
    };

    let db = match lock.as_ref() {
        Some(d) => d,
        None => return vec![],
    };

    let mut classes: Vec<String> = Vec::new();

    // Collect from components
    for comp in &db.components {
        classes.extend(comp.css_classes.clone());
    }

    // Collect from typography
    for typo in &db.typography {
        classes.extend(typo.classes.clone());
    }

    // Collect from layout
    for layout in &db.layout {
        classes.extend(layout.classes.clone());
    }

    // Collect from spacing
    for spacing in &db.spacing {
        classes.extend(spacing.examples.clone());
    }

    // Collect from utilities
    for util in &db.utilities {
        classes.extend(util.classes.clone());
    }

    // Deduplicate
    classes.sort();
    classes.dedup();

    classes
}

/// Build a HashMap for O(1) class validation
#[allow(dead_code)]
pub fn build_class_lookup() -> HashMap<String, bool> {
    get_all_valid_classes()
        .into_iter()
        .map(|class| (class, true))
        .collect()
}

// ============================================================================
// Tests
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    const TEST_DB_JSON: &str = r#"{
        "version": "5.4.0",
        "components": [
            {
                "name": "Button",
                "description": "Use the button component for main actions.",
                "keywords": ["button", "submit", "action", "cta"],
                "css_classes": ["govuk-button", "govuk-button--secondary"],
                "html_example": "<button class=\"govuk-button\">Save</button>",
                "accessibility_notes": "Use button element for actions."
            }
        ],
        "typography": [],
        "layout": [],
        "spacing": [],
        "utilities": []
    }"#;

    #[test]
    fn test_load_database() {
        assert!(load_component_database(TEST_DB_JSON).is_ok());
        assert!(is_database_loaded());
    }

    #[test]
    fn test_find_relevant_components() {
        load_component_database(TEST_DB_JSON).unwrap();
        let results = find_relevant_components("button", 5);
        assert!(!results.is_empty());
        assert_eq!(results[0].component.name, "Button");
    }

    #[test]
    fn test_get_component_by_name() {
        load_component_database(TEST_DB_JSON).unwrap();
        let button = get_component_by_name("Button");
        assert!(button.is_some());
        assert_eq!(button.unwrap().name, "Button");
    }
}
