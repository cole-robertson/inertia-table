use std::collections::BTreeMap;

use serde_json::Value;

use crate::clause;
use crate::protocol::{ActiveFilter, SortEntry};
use crate::search_syntax::{ParsedSearchSyntax, parse_search_syntax};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SqlDialect {
    Sqlite,
    Postgres,
    Mysql,
}

#[derive(Clone, Debug, PartialEq)]
pub enum SqlParam {
    Text(String),
    Int(i64),
    Float(f64),
    Bool(bool),
    Null,
}

#[derive(Clone, Debug)]
pub struct CompiledWhere {
    pub sql: String,
    pub params: Vec<SqlParam>,
    pub search_syntax: Option<ParsedSearchSyntax>,
}

#[derive(Clone, Debug)]
pub struct ColumnSqlSpec {
    pub attribute: String,
    pub sql_expr: String,
    pub sortable: bool,
    pub searchable: bool,
    pub search_map: Option<BTreeMap<String, String>>,
    pub sort_priority: Option<Vec<String>>,
}

#[derive(Clone, Debug)]
pub struct FilterSqlSpec {
    pub attribute: String,
    pub sql_expr: String,
    pub filter_type: String,
    pub search_key: Option<String>,
}

/// Compiles safe parameterized WHERE clauses from table search, Power Search syntax,
/// and active filters. Column expressions are strictly allowlisted from developer-defined
/// `ColumnSqlSpec` / `FilterSqlSpec` — user input ONLY enters bound `SqlParam`s.
pub fn compile_where(
    dialect: SqlDialect,
    search: &str,
    search_syntax_enabled: bool,
    filters: &[ActiveFilter],
    columns: &[ColumnSqlSpec],
    filter_specs: &[FilterSqlSpec],
    base_conditions: &[String],
) -> CompiledWhere {
    let mut clauses: Vec<String> = base_conditions.to_vec();
    let mut params: Vec<SqlParam> = Vec::new();
    let mut next_placeholder = |params: &mut Vec<SqlParam>, val: SqlParam| -> String {
        params.push(val);
        match dialect {
            SqlDialect::Postgres => format!("${}", params.len()),
            SqlDialect::Sqlite | SqlDialect::Mysql => "?".to_owned(),
        }
    };

    let mut syntax_result = None;
    let mut free_text = search.trim().to_owned();

    if search_syntax_enabled && !free_text.is_empty() {
        let allowed: Vec<String> = filter_specs
            .iter()
            .map(|f| {
                f.search_key
                    .clone()
                    .unwrap_or_else(|| f.attribute.clone())
                    .to_ascii_lowercase()
            })
            .collect();
        let parsed = parse_search_syntax(&free_text, &allowed);
        for tok in &parsed.tokens {
            if !tok.valid {
                continue;
            }
            let Some(key) = tok.key.as_deref() else {
                continue;
            };
            if key == "is" {
                let target = tok.value.as_str().unwrap_or("").to_ascii_lowercase();
                if let Some(spec) = filter_specs.iter().find(|f| {
                    let sk = f
                        .search_key
                        .as_deref()
                        .unwrap_or(&f.attribute)
                        .to_ascii_lowercase();
                    sk == target || sk == format!("is_{target}")
                }) {
                    apply_filter_clause(
                        &mut clauses,
                        &mut params,
                        &mut next_placeholder,
                        spec,
                        clause::EQUALS,
                        &Value::Bool(!tok.negated),
                    );
                }
                continue;
            }

            if let Some(spec) = filter_specs.iter().find(|f| {
                f.search_key
                    .as_deref()
                    .unwrap_or(&f.attribute)
                    .eq_ignore_ascii_case(key)
            }) {
                let c = match tok.operator.as_deref() {
                    Some("between") => clause::BETWEEN,
                    Some(">=") => {
                        if spec.filter_type == "date" {
                            clause::ON_OR_AFTER
                        } else {
                            clause::GREATER_THAN_OR_EQUAL
                        }
                    }
                    Some("<=") => {
                        if spec.filter_type == "date" {
                            clause::ON_OR_BEFORE
                        } else {
                            clause::LESS_THAN_OR_EQUAL
                        }
                    }
                    Some(">") => {
                        if spec.filter_type == "date" {
                            clause::AFTER
                        } else {
                            clause::GREATER_THAN
                        }
                    }
                    Some("<") => {
                        if spec.filter_type == "date" {
                            clause::BEFORE
                        } else {
                            clause::LESS_THAN
                        }
                    }
                    Some("in") => {
                        if tok.negated {
                            clause::NOT_IN
                        } else {
                            clause::IN
                        }
                    }
                    _ => {
                        if tok.negated {
                            clause::NOT_EQUALS
                        } else {
                            clause::EQUALS
                        }
                    }
                };
                apply_filter_clause(
                    &mut clauses,
                    &mut params,
                    &mut next_placeholder,
                    spec,
                    c,
                    &tok.value,
                );
            }
        }
        free_text = parsed.free_text.trim().to_owned();
        syntax_result = Some(parsed);
    }

    if !free_text.is_empty() {
        let lower_q = free_text.to_ascii_lowercase();
        let pattern = format!("%{}%", escape_like(&lower_q));
        let mut or_parts = Vec::new();
        for col in columns.iter().filter(|c| c.searchable) {
            if let Some(ref map) = col.search_map {
                let matched: Vec<String> = map
                    .iter()
                    .filter(|(_, label)| label.to_ascii_lowercase().contains(&lower_q))
                    .map(|(k, _)| k.clone())
                    .collect();
                if !matched.is_empty() {
                    let phs: Vec<String> = matched
                        .into_iter()
                        .map(|k| next_placeholder(&mut params, SqlParam::Text(k)))
                        .collect();
                    or_parts.push(format!("{} IN ({})", col.sql_expr, phs.join(", ")));
                }
            } else {
                let ph = next_placeholder(&mut params, SqlParam::Text(pattern.clone()));
                or_parts.push(format!(
                    "LOWER(CAST({} AS TEXT)) LIKE {ph} ESCAPE '\\'",
                    col.sql_expr
                ));
            }
        }
        if !or_parts.is_empty() {
            clauses.push(format!("({})", or_parts.join(" OR ")));
        } else if columns.iter().any(|c| c.searchable) {
            clauses.push("1 = 0".to_owned());
        }
    }

    for af in filters {
        if !clause::is_valid(&af.clause) {
            continue;
        }
        if let Some(spec) = filter_specs.iter().find(|f| f.attribute == af.attribute) {
            apply_filter_clause(
                &mut clauses,
                &mut params,
                &mut next_placeholder,
                spec,
                &af.clause,
                &af.value,
            );
        }
    }

    let sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };

    CompiledWhere {
        sql,
        params,
        search_syntax: syntax_result,
    }
}

pub fn compile_order_by(
    sort: &[SortEntry],
    columns: &[ColumnSqlSpec],
    multi_sort: bool,
    fallback_order: &str,
) -> String {
    let limit = if multi_sort { sort.len() } else { sort.len().min(1) };
    let mut parts = Vec::new();

    for entry in sort.iter().take(limit) {
        let Some(col) = columns
            .iter()
            .find(|c| c.attribute == entry.attribute && c.sortable)
        else {
            continue;
        };
        let dir = if entry.direction.eq_ignore_ascii_case("desc") {
            "DESC"
        } else {
            "ASC"
        };
        if let Some(ref priority) = col.sort_priority && !priority.is_empty() {
            let mut case = format!("CASE {}", col.sql_expr);
            for (idx, val) in priority.iter().enumerate() {
                let safe = val.replace('\'', "''");
                case.push_str(&format!(" WHEN '{safe}' THEN {idx}"));
            }
            case.push_str(&format!(" ELSE {} END {dir}", priority.len()));
            parts.push(case);
        } else {
            parts.push(format!("{} {dir}", col.sql_expr));
        }
    }

    if parts.is_empty() {
        if fallback_order.trim().is_empty() {
            String::new()
        } else {
            format!("ORDER BY {fallback_order}")
        }
    } else {
        format!("ORDER BY {}", parts.join(", "))
    }
}

fn apply_filter_clause<F>(
    clauses: &mut Vec<String>,
    params: &mut Vec<SqlParam>,
    next_ph: &mut F,
    spec: &FilterSqlSpec,
    c: &str,
    val: &Value,
) where
    F: FnMut(&mut Vec<SqlParam>, SqlParam) -> String,
{
    let col = &spec.sql_expr;
    match c {
        clause::IS_SET => {
            clauses.push(format!("({col} IS NOT NULL AND CAST({col} AS TEXT) != '')"));
        }
        clause::IS_NOT_SET => {
            clauses.push(format!("({col} IS NULL OR CAST({col} AS TEXT) = '')"));
        }
        clause::EQUALS => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("{col} = {ph}"));
        }
        clause::NOT_EQUALS => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("({col} != {ph} OR {col} IS NULL)"));
        }
        clause::CONTAINS => {
            let pat = format!("%{}%", escape_like(&val_as_string(val).to_ascii_lowercase()));
            let ph = next_ph(params, SqlParam::Text(pat));
            clauses.push(format!("LOWER(CAST({col} AS TEXT)) LIKE {ph} ESCAPE '\\'"));
        }
        clause::NOT_CONTAINS => {
            let pat = format!("%{}%", escape_like(&val_as_string(val).to_ascii_lowercase()));
            let ph = next_ph(params, SqlParam::Text(pat));
            clauses.push(format!(
                "(LOWER(CAST({col} AS TEXT)) NOT LIKE {ph} ESCAPE '\\' OR {col} IS NULL)"
            ));
        }
        clause::STARTS_WITH => {
            let pat = format!("{}%", escape_like(&val_as_string(val).to_ascii_lowercase()));
            let ph = next_ph(params, SqlParam::Text(pat));
            clauses.push(format!("LOWER(CAST({col} AS TEXT)) LIKE {ph} ESCAPE '\\'"));
        }
        clause::ENDS_WITH => {
            let pat = format!("%{}", escape_like(&val_as_string(val).to_ascii_lowercase()));
            let ph = next_ph(params, SqlParam::Text(pat));
            clauses.push(format!("LOWER(CAST({col} AS TEXT)) LIKE {ph} ESCAPE '\\'"));
        }
        clause::GREATER_THAN | clause::AFTER => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("{col} > {ph}"));
        }
        clause::GREATER_THAN_OR_EQUAL | clause::ON_OR_AFTER => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("{col} >= {ph}"));
        }
        clause::LESS_THAN | clause::BEFORE => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("{col} < {ph}"));
        }
        clause::LESS_THAN_OR_EQUAL | clause::ON_OR_BEFORE => {
            let ph = next_ph(params, coerce_param(spec, val));
            clauses.push(format!("{col} <= {ph}"));
        }
        clause::BETWEEN => {
            if let Some(arr) = val.as_array() {
                if let Some(low) = arr.first() && !is_empty_val(low) {
                    let ph = next_ph(params, coerce_param(spec, low));
                    clauses.push(format!("{col} >= {ph}"));
                }
                if let Some(high) = arr.get(1) && !is_empty_val(high) {
                    let ph = next_ph(params, coerce_param(spec, high));
                    clauses.push(format!("{col} <= {ph}"));
                }
            }
        }
        clause::IN | clause::NOT_IN => {
            let items: Vec<SqlParam> = match val {
                Value::Array(arr) => arr
                    .iter()
                    .filter(|v| !is_empty_val(v))
                    .map(|v| coerce_param(spec, v))
                    .collect(),
                other if !is_empty_val(other) => vec![coerce_param(spec, other)],
                _ => Vec::new(),
            };
            if !items.is_empty() {
                let phs: Vec<String> = items.into_iter().map(|p| next_ph(params, p)).collect();
                if c == clause::IN {
                    clauses.push(format!("{col} IN ({})", phs.join(", ")));
                } else {
                    clauses.push(format!("({col} NOT IN ({}) OR {col} IS NULL)", phs.join(", ")));
                }
            }
        }
        _ => {}
    }
}

fn coerce_param(spec: &FilterSqlSpec, val: &Value) -> SqlParam {
    match spec.filter_type.as_str() {
        "boolean" => match val {
            Value::Bool(b) => SqlParam::Bool(*b),
            Value::String(s) => SqlParam::Bool(matches!(s.to_ascii_lowercase().as_str(), "1" | "true" | "yes")),
            Value::Number(n) => SqlParam::Bool(n.as_i64().unwrap_or(0) != 0),
            _ => SqlParam::Null,
        },
        "numeric" => match val {
            Value::Number(n) => {
                if let Some(i) = n.as_i64() {
                    SqlParam::Int(i)
                } else {
                    SqlParam::Float(n.as_f64().unwrap_or(0.0))
                }
            }
            Value::String(s) => {
                if let Ok(i) = s.trim().parse::<i64>() {
                    SqlParam::Int(i)
                } else if let Ok(f) = s.trim().parse::<f64>() {
                    SqlParam::Float(f)
                } else {
                    SqlParam::Text(s.clone())
                }
            }
            _ => SqlParam::Null,
        },
        _ => match val {
            Value::Null => SqlParam::Null,
            Value::String(s) => SqlParam::Text(s.clone()),
            other => SqlParam::Text(other.to_string()),
        },
    }
}

fn val_as_string(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Null => String::new(),
        other => other.to_string(),
    }
}

fn is_empty_val(v: &Value) -> bool {
    match v {
        Value::Null => true,
        Value::String(s) => s.trim().is_empty(),
        Value::Array(a) => a.is_empty(),
        _ => false,
    }
}

fn escape_like(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}
