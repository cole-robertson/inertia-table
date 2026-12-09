use serde_json::Value;

const FORMULA_PREFIXES: &[char] = &['=', '+', '-', '@', '\t', '\r'];

pub fn sanitize_formula_cell(value: &str, allow_formulas: bool) -> String {
    if allow_formulas || value.is_empty() {
        return value.to_owned();
    }
    if value.chars().next().is_some_and(|c| FORMULA_PREFIXES.contains(&c)) {
        format!("'{value}")
    } else {
        value.to_owned()
    }
}

fn escape_csv_field(field: &str) -> String {
    if field.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_owned()
    }
}

pub fn render_csv(
    headers: &[String],
    rows: &[Vec<String>],
    allow_formulas: bool,
) -> String {
    let mut out = String::new();
    let header_line: Vec<String> = headers
        .iter()
        .map(|h| escape_csv_field(&sanitize_formula_cell(h, allow_formulas)))
        .collect();
    out.push_str(&header_line.join(","));
    out.push('\n');

    for row in rows {
        let line: Vec<String> = row
            .iter()
            .map(|cell| escape_csv_field(&sanitize_formula_cell(cell, allow_formulas)))
            .collect();
        out.push_str(&line.join(","));
        out.push('\n');
    }
    out
}

pub fn value_to_display_string(val: &Value) -> String {
    match val {
        Value::Null => String::new(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::String(s) => s.clone(),
        Value::Array(arr) => arr
            .iter()
            .map(value_to_display_string)
            .collect::<Vec<_>>()
            .join(", "),
        Value::Object(_) => val.to_string(),
    }
}
