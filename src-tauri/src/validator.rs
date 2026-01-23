/**
 * Validator Module - HTML and CSS Validation for GOV.UK Components
 *
 * This module validates generated HTML to ensure it uses valid GOV.UK
 * Design System classes and follows proper HTML structure.
 */

use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::RwLock;

// ============================================================================
// Types
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CssClassCategory {
    #[serde(default)]
    pub base: Vec<String>,
    #[serde(default)]
    pub modifiers: Vec<String>,
    #[serde(default)]
    pub wrappers: Vec<String>,
    #[serde(default)]
    pub groups: Vec<String>,
    #[serde(default)]
    pub colors: Vec<String>,
    #[serde(default)]
    pub cell_modifiers: Vec<String>,
    #[serde(default)]
    pub caption_modifiers: Vec<String>,
    #[serde(default)]
    pub hidden: Vec<String>,
    #[serde(default)]
    pub card: Vec<String>,
    // Typography-specific
    #[serde(default)]
    pub headings: Vec<String>,
    #[serde(default)]
    pub body: Vec<String>,
    #[serde(default)]
    pub captions: Vec<String>,
    #[serde(default)]
    pub links: Vec<String>,
    #[serde(default)]
    pub lists: Vec<String>,
    #[serde(default)]
    pub sections: Vec<String>,
    // Layout-specific
    #[serde(default)]
    pub width_containers: Vec<String>,
    #[serde(default)]
    pub main_wrapper: Vec<String>,
    #[serde(default)]
    pub grid: Vec<String>,
    // Spacing
    #[serde(default)]
    pub margin_top: Vec<String>,
    #[serde(default)]
    pub margin_bottom: Vec<String>,
    #[serde(default)]
    pub margin_left: Vec<String>,
    #[serde(default)]
    pub margin_right: Vec<String>,
    #[serde(default)]
    pub margin: Vec<String>,
    #[serde(default)]
    pub padding_top: Vec<String>,
    #[serde(default)]
    pub padding_bottom: Vec<String>,
    #[serde(default)]
    pub padding_left: Vec<String>,
    #[serde(default)]
    pub padding_right: Vec<String>,
    #[serde(default)]
    pub padding: Vec<String>,
    #[serde(default)]
    pub static_margin: Vec<String>,
    #[serde(default)]
    pub static_padding: Vec<String>,
    // Display
    #[serde(default)]
    pub visibility: Vec<String>,
    #[serde(default)]
    pub text_align: Vec<String>,
    // Font
    #[serde(default)]
    pub weight: Vec<String>,
    #[serde(default)]
    pub size: Vec<String>,
    #[serde(default)]
    pub tabular: Vec<String>,
    // Width
    #[serde(default)]
    pub overrides: Vec<String>,
    #[serde(default)]
    pub helpers: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CssClassDatabase {
    pub version: String,
    pub description: String,
    pub categories: std::collections::HashMap<String, CssClassCategory>,
    #[serde(default)]
    pub all_classes: Vec<String>,
    #[serde(default)]
    pub patterns: std::collections::HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ValidationResult {
    pub is_valid: bool,
    pub errors: Vec<ValidationError>,
    pub warnings: Vec<ValidationWarning>,
    pub stats: ValidationStats,
}

#[derive(Debug, Clone, Serialize)]
pub struct ValidationError {
    pub error_type: String,
    pub message: String,
    pub class_name: Option<String>,
    pub suggestion: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ValidationWarning {
    pub warning_type: String,
    pub message: String,
    pub class_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ValidationStats {
    pub total_classes: usize,
    pub govuk_classes: usize,
    pub valid_govuk_classes: usize,
    pub invalid_govuk_classes: usize,
    pub non_govuk_classes: usize,
}

// ============================================================================
// Global State
// ============================================================================

static CSS_CLASS_DB: Lazy<RwLock<Option<HashSet<String>>>> = Lazy::new(|| RwLock::new(None));
static CLASS_PATTERNS: Lazy<RwLock<Option<Vec<Regex>>>> = Lazy::new(|| RwLock::new(None));

// ============================================================================
// Loading Functions
// ============================================================================

/// Load the CSS class database from JSON
pub fn load_css_database(json_content: &str) -> Result<(), String> {
    let db: CssClassDatabase = serde_json::from_str(json_content)
        .map_err(|e| format!("Failed to parse CSS database: {}", e))?;

    let mut all_classes: HashSet<String> = HashSet::new();

    // Extract all classes from all categories
    for (_category_name, category) in &db.categories {
        extract_classes_from_category(category, &mut all_classes);
    }

    // Add explicitly listed classes
    for class in &db.all_classes {
        all_classes.insert(class.clone());
    }

    // Store the class set
    {
        let mut lock = CSS_CLASS_DB.write().map_err(|e| format!("Lock error: {}", e))?;
        *lock = Some(all_classes);
    }

    // Compile patterns for dynamic class validation
    let mut patterns: Vec<Regex> = Vec::new();

    // Add default patterns for dynamic classes
    // Margin/padding with numbers 0-9
    if let Ok(re) = Regex::new(r"^govuk-!-(margin|padding)(-top|-bottom|-left|-right)?-[0-9]$") {
        patterns.push(re);
    }
    // Static margin/padding
    if let Ok(re) = Regex::new(r"^govuk-!-static-(margin|padding)(-top|-bottom|-left|-right)?-[0-9]$") {
        patterns.push(re);
    }
    // Font sizes
    if let Ok(re) = Regex::new(r"^govuk-!-font-size-(14|16|19|24|27|36|48|80)$") {
        patterns.push(re);
    }
    // Width fractions
    if let Ok(re) = Regex::new(r"^govuk-!-width-(one-quarter|one-third|one-half|two-thirds|three-quarters|full)$") {
        patterns.push(re);
    }
    // Grid columns
    if let Ok(re) = Regex::new(r"^govuk-grid-column-(one-quarter|one-third|one-half|two-thirds|three-quarters|full)(-from-desktop)?$") {
        patterns.push(re);
    }
    // Input widths
    if let Ok(re) = Regex::new(r"^govuk-input--width-(2|3|4|5|10|20)$") {
        patterns.push(re);
    }

    {
        let mut lock = CLASS_PATTERNS.write().map_err(|e| format!("Lock error: {}", e))?;
        *lock = Some(patterns);
    }

    Ok(())
}

/// Extract all classes from a category
fn extract_classes_from_category(category: &CssClassCategory, set: &mut HashSet<String>) {
    let fields = [
        &category.base,
        &category.modifiers,
        &category.wrappers,
        &category.groups,
        &category.colors,
        &category.cell_modifiers,
        &category.caption_modifiers,
        &category.hidden,
        &category.card,
        &category.headings,
        &category.body,
        &category.captions,
        &category.links,
        &category.lists,
        &category.sections,
        &category.width_containers,
        &category.main_wrapper,
        &category.grid,
        &category.margin_top,
        &category.margin_bottom,
        &category.margin_left,
        &category.margin_right,
        &category.margin,
        &category.padding_top,
        &category.padding_bottom,
        &category.padding_left,
        &category.padding_right,
        &category.padding,
        &category.static_margin,
        &category.static_padding,
        &category.visibility,
        &category.text_align,
        &category.weight,
        &category.size,
        &category.tabular,
        &category.overrides,
        &category.helpers,
    ];

    for field in fields {
        for class in field {
            set.insert(class.clone());
        }
    }
}

/// Check if the CSS database is loaded
pub fn is_css_database_loaded() -> bool {
    CSS_CLASS_DB
        .read()
        .map(|lock| lock.is_some())
        .unwrap_or(false)
}

// ============================================================================
// Validation Functions
// ============================================================================

/// Validate HTML content for GOV.UK class usage
pub fn validate_html(html: &str) -> ValidationResult {
    let mut errors: Vec<ValidationError> = Vec::new();
    let mut warnings: Vec<ValidationWarning> = Vec::new();
    let mut stats = ValidationStats {
        total_classes: 0,
        govuk_classes: 0,
        valid_govuk_classes: 0,
        invalid_govuk_classes: 0,
        non_govuk_classes: 0,
    };

    // Extract all class attributes from HTML
    let class_regex = Regex::new(r#"class\s*=\s*["']([^"']+)["']"#).unwrap();

    for cap in class_regex.captures_iter(html) {
        if let Some(class_str) = cap.get(1) {
            let classes: Vec<&str> = class_str.as_str().split_whitespace().collect();

            for class in classes {
                stats.total_classes += 1;

                if class.starts_with("govuk-") {
                    stats.govuk_classes += 1;

                    if is_valid_govuk_class(class) {
                        stats.valid_govuk_classes += 1;
                    } else {
                        stats.invalid_govuk_classes += 1;

                        let suggestion = suggest_correction(class);
                        errors.push(ValidationError {
                            error_type: "invalid_class".to_string(),
                            message: format!("Invalid GOV.UK class: '{}'", class),
                            class_name: Some(class.to_string()),
                            suggestion,
                        });
                    }
                } else {
                    stats.non_govuk_classes += 1;

                    // Warn about potential typos
                    if class.starts_with("gov-") || class.starts_with("uk-") {
                        warnings.push(ValidationWarning {
                            warning_type: "possible_typo".to_string(),
                            message: format!(
                                "Class '{}' looks like a typo. Did you mean 'govuk-'?",
                                class
                            ),
                            class_name: Some(class.to_string()),
                        });
                    }
                }
            }
        }
    }

    // Check for common HTML issues
    check_html_structure(html, &mut errors, &mut warnings);

    ValidationResult {
        is_valid: errors.is_empty(),
        errors,
        warnings,
        stats,
    }
}

/// Check if a class is a valid GOV.UK class
pub fn is_valid_govuk_class(class: &str) -> bool {
    // Check against static class set
    if let Ok(lock) = CSS_CLASS_DB.read() {
        if let Some(classes) = lock.as_ref() {
            if classes.contains(class) {
                return true;
            }
        }
    }

    // Check against dynamic patterns
    if let Ok(lock) = CLASS_PATTERNS.read() {
        if let Some(patterns) = lock.as_ref() {
            for pattern in patterns {
                if pattern.is_match(class) {
                    return true;
                }
            }
        }
    }

    false
}

/// Suggest a correction for an invalid class
fn suggest_correction(invalid_class: &str) -> Option<String> {
    let lock = CSS_CLASS_DB.read().ok()?;
    let classes = lock.as_ref()?;

    // Simple Levenshtein-like matching
    let mut best_match: Option<(&String, usize)> = None;

    for valid_class in classes {
        let distance = levenshtein_distance(invalid_class, valid_class);
        if distance <= 3 {
            match &best_match {
                Some((_, best_dist)) if distance < *best_dist => {
                    best_match = Some((valid_class, distance));
                }
                None => {
                    best_match = Some((valid_class, distance));
                }
                _ => {}
            }
        }
    }

    best_match.map(|(class, _)| class.clone())
}

/// Calculate Levenshtein distance between two strings
fn levenshtein_distance(a: &str, b: &str) -> usize {
    let a_len = a.len();
    let b_len = b.len();

    if a_len == 0 {
        return b_len;
    }
    if b_len == 0 {
        return a_len;
    }

    let mut matrix = vec![vec![0usize; b_len + 1]; a_len + 1];

    for i in 0..=a_len {
        matrix[i][0] = i;
    }
    for j in 0..=b_len {
        matrix[0][j] = j;
    }

    let a_chars: Vec<char> = a.chars().collect();
    let b_chars: Vec<char> = b.chars().collect();

    for i in 1..=a_len {
        for j in 1..=b_len {
            let cost = if a_chars[i - 1] == b_chars[j - 1] {
                0
            } else {
                1
            };
            matrix[i][j] = *[
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost,
            ]
            .iter()
            .min()
            .unwrap();
        }
    }

    matrix[a_len][b_len]
}

/// Check HTML structure for common issues
fn check_html_structure(
    html: &str,
    _errors: &mut Vec<ValidationError>,
    warnings: &mut Vec<ValidationWarning>,
) {
    // Check for unclosed tags (simple check)
    let self_closing = ["br", "hr", "img", "input", "meta", "link"];
    let tag_regex = Regex::new(r"<(/?)(\w+)[^>]*(/?)>").unwrap();

    let mut tag_stack: Vec<String> = Vec::new();

    for cap in tag_regex.captures_iter(html) {
        let is_closing = cap.get(1).map(|m| m.as_str() == "/").unwrap_or(false);
        let tag_name = cap.get(2).map(|m| m.as_str().to_lowercase()).unwrap_or_default();
        let is_self_closing = cap.get(3).map(|m| m.as_str() == "/").unwrap_or(false);

        if self_closing.contains(&tag_name.as_str()) || is_self_closing {
            continue;
        }

        if is_closing {
            if let Some(last_tag) = tag_stack.pop() {
                if last_tag != tag_name {
                    warnings.push(ValidationWarning {
                        warning_type: "mismatched_tags".to_string(),
                        message: format!(
                            "Possible mismatched tags: expected </{}>, found </{}>",
                            last_tag, tag_name
                        ),
                        class_name: None,
                    });
                }
            }
        } else {
            tag_stack.push(tag_name);
        }
    }

    // Report unclosed tags
    for unclosed in &tag_stack {
        warnings.push(ValidationWarning {
            warning_type: "unclosed_tag".to_string(),
            message: format!("Possibly unclosed tag: <{}>", unclosed),
            class_name: None,
        });
    }

    // Check for empty elements that shouldn't be empty
    let empty_check = [
        ("button", "Button should have content"),
        ("a", "Link should have content"),
        ("label", "Label should have content"),
        ("h1", "Heading should have content"),
        ("h2", "Heading should have content"),
        ("h3", "Heading should have content"),
    ];

    for (tag, message) in empty_check {
        let pattern = format!(r"<{}\s*[^>]*>\s*</{}>", tag, tag);
        if let Ok(re) = Regex::new(&pattern) {
            if re.is_match(html) {
                warnings.push(ValidationWarning {
                    warning_type: "empty_element".to_string(),
                    message: message.to_string(),
                    class_name: None,
                });
            }
        }
    }

    // Check for missing required attributes
    let input_without_type = Regex::new(r"<input(?![^>]*type=)[^>]*>").unwrap();
    if input_without_type.is_match(html) {
        warnings.push(ValidationWarning {
            warning_type: "missing_attribute".to_string(),
            message: "Input element without type attribute".to_string(),
            class_name: None,
        });
    }

    // Check for button without type
    let button_without_type = Regex::new(r"<button(?![^>]*type=)[^>]*>").unwrap();
    if button_without_type.is_match(html) {
        warnings.push(ValidationWarning {
            warning_type: "missing_attribute".to_string(),
            message: "Button without type attribute (defaults to 'submit')".to_string(),
            class_name: None,
        });
    }
}

/// Extract all classes from HTML
pub fn extract_classes(html: &str) -> Vec<String> {
    let class_regex = Regex::new(r#"class\s*=\s*["']([^"']+)["']"#).unwrap();
    let mut classes: Vec<String> = Vec::new();

    for cap in class_regex.captures_iter(html) {
        if let Some(class_str) = cap.get(1) {
            for class in class_str.as_str().split_whitespace() {
                classes.push(class.to_string());
            }
        }
    }

    classes
}

/// Extract only GOV.UK classes from HTML
pub fn extract_govuk_classes(html: &str) -> Vec<String> {
    extract_classes(html)
        .into_iter()
        .filter(|c| c.starts_with("govuk-"))
        .collect()
}

// ============================================================================
// Tests
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_classes() {
        let html = r#"<div class="govuk-button govuk-button--primary custom-class">"#;
        let classes = extract_classes(html);
        assert_eq!(classes.len(), 3);
        assert!(classes.contains(&"govuk-button".to_string()));
    }

    #[test]
    fn test_extract_govuk_classes() {
        let html = r#"<div class="govuk-button custom-class">"#;
        let classes = extract_govuk_classes(html);
        assert_eq!(classes.len(), 1);
        assert_eq!(classes[0], "govuk-button");
    }

    #[test]
    fn test_levenshtein_distance() {
        assert_eq!(levenshtein_distance("button", "button"), 0);
        assert_eq!(levenshtein_distance("button", "buttn"), 1);
        assert_eq!(levenshtein_distance("", "abc"), 3);
    }
}
