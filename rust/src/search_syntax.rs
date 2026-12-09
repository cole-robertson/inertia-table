use serde_json::Value;

use crate::protocol::SearchSyntaxToken;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct ParsedSearchSyntax {
    pub tokens: Vec<SearchSyntaxToken>,
    pub free_text: String,
    pub diagnostics: Vec<String>,
}

/// Parses Power Search syntax identically to `inertia-table-react` and Ruby `inertia_table`.
pub fn parse_search_syntax(input: &str, allowed_keys: &[String]) -> ParsedSearchSyntax {
    let allowed: Vec<String> = allowed_keys.iter().map(|k| k.to_ascii_lowercase()).collect();
    let parts = split_preserving_quotes(input);

    let mut tokens = Vec::new();
    let mut free_parts = Vec::new();
    let mut diagnostics = Vec::new();

    'parts: for part in parts {
        let Some((negated, key_str, raw_val_str)) = split_key_value(&part) else {
            free_parts.push(strip_quotes(&part).to_owned());
            continue;
        };

        let key_lower = key_str.to_ascii_lowercase();
        let raw_val = raw_val_str.to_owned();

        if raw_val.is_empty() {
            let err = format!(r#"Missing value for "{key_lower}:""#);
            diagnostics.push(err.clone());
            tokens.push(SearchSyntaxToken {
                raw: part,
                key: Some(key_lower),
                negated,
                operator: None,
                value: Value::String(String::new()),
                valid: false,
                error: Some(err),
            });
            continue;
        }

        if !allowed.is_empty() && key_lower != "is" && !allowed.iter().any(|k| k == &key_lower) {
            let err = format!(r#"Unknown search key "{key_lower}""#);
            diagnostics.push(err.clone());
            tokens.push(SearchSyntaxToken {
                raw: part,
                key: Some(key_lower),
                negated,
                operator: None,
                value: Value::String(strip_quotes(&raw_val).to_owned()),
                valid: false,
                error: Some(err),
            });
            continue;
        }

        if !is_quoted(&raw_val) && let Some((start, end)) = raw_val.split_once("..") {
            tokens.push(SearchSyntaxToken {
                raw: part,
                key: Some(key_lower),
                negated,
                operator: Some("between".to_owned()),
                value: Value::Array(vec![
                    Value::String(strip_quotes(start).to_owned()),
                    Value::String(strip_quotes(end).to_owned()),
                ]),
                valid: true,
                error: None,
            });
            continue;
        }

        if !is_quoted(&raw_val) {
            for op in [">=", "<=", ">", "<"] {
                if let Some(rest) = raw_val.strip_prefix(op) && !rest.is_empty() {
                    tokens.push(SearchSyntaxToken {
                        raw: part,
                        key: Some(key_lower),
                        negated,
                        operator: Some(op.to_owned()),
                        value: Value::String(strip_quotes(rest).to_owned()),
                        valid: true,
                        error: None,
                    });
                    continue 'parts;
                }
            }
        }

        if !is_quoted(&raw_val) && raw_val.contains(',') {
            let vals: Vec<Value> = raw_val
                .split(',')
                .map(|v| strip_quotes(v.trim()).to_owned())
                .filter(|v| !v.is_empty())
                .map(Value::String)
                .collect();
            tokens.push(SearchSyntaxToken {
                raw: part,
                key: Some(key_lower),
                negated,
                operator: Some("in".to_owned()),
                value: Value::Array(vals),
                valid: true,
                error: None,
            });
            continue;
        }

        tokens.push(SearchSyntaxToken {
            raw: part,
            key: Some(key_lower),
            negated,
            operator: Some("equals".to_owned()),
            value: Value::String(strip_quotes(&raw_val).to_owned()),
            valid: true,
            error: None,
        });
    }

    ParsedSearchSyntax {
        tokens,
        free_text: free_parts.join(" "),
        diagnostics,
    }
}

fn split_key_value(part: &str) -> Option<(bool, &str, &str)> {
    let (negated, rest) = match part.strip_prefix('-') {
        Some(r) => (true, r),
        None => (false, part),
    };
    let (key, val) = rest.split_once(':')?;
    let mut chars = key.chars();
    let first = chars.next()?;
    if !(first.is_ascii_alphabetic() || first == '_') {
        return None;
    }
    if !chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-')) {
        return None;
    }
    Some((negated, key, val))
}

fn split_preserving_quotes(input: &str) -> Vec<String> {
    let mut parts = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut quote_char = '\0';

    for ch in input.chars() {
        if in_quotes {
            current.push(ch);
            if ch == quote_char {
                in_quotes = false;
            }
        } else if ch == '"' || ch == '\'' {
            in_quotes = true;
            quote_char = ch;
            current.push(ch);
        } else if ch.is_whitespace() {
            if !current.is_empty() {
                parts.push(std::mem::take(&mut current));
            }
        } else {
            current.push(ch);
        }
    }
    if !current.is_empty() {
        parts.push(current);
    }
    parts
}

fn is_quoted(s: &str) -> bool {
    s.len() >= 2
        && ((s.starts_with('"') && s.ends_with('"')) || (s.starts_with('\'') && s.ends_with('\'')))
}

fn strip_quotes(s: &str) -> &str {
    if is_quoted(s) {
        &s[1..s.len() - 1]
    } else {
        s
    }
}
