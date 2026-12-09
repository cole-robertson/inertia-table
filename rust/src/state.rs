use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::clause;
use crate::protocol::{ActiveFilter, SortEntry};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedQueryState {
    pub search: String,
    pub sort: Vec<SortEntry>,
    pub filters: Vec<ActiveFilter>,
    pub columns: Vec<String>,
    pub page: u64,
    pub per_page: Option<u64>,
    pub cursor: Option<String>,
    pub view_id: Option<String>,
}

/// Parses URL query string per `protocol/url-state.md` identically to JS and Ruby.
pub fn parse_table_query(query_string: &str, table_name: &str) -> ParsedQueryState {
    let raw = query_string.strip_prefix('?').unwrap_or(query_string);
    let pairs: Vec<(String, String)> = url::form_urlencoded::parse(raw.as_bytes())
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();

    let is_default = table_name.is_empty() || table_name == "default";
    let key_for = |k: &str| -> String {
        if is_default {
            k.to_owned()
        } else {
            format!("{table_name}[{k}]")
        }
    };

    let get_first = |target: &str| -> Option<String> {
        pairs.iter().find(|(k, _)| k == target).map(|(_, v)| v.clone())
    };

    let search = get_first(&key_for("search")).unwrap_or_default();
    let sort = parse_sort_param(&get_first(&key_for("sort")).unwrap_or_default());
    let columns = get_first(&key_for("columns"))
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .collect();

    let page = get_first(&key_for("page"))
        .and_then(|s| s.parse::<u64>().ok())
        .filter(|&n| n >= 1)
        .unwrap_or(1);

    let per_page = get_first(&key_for("perPage"))
        .or_else(|| get_first(&key_for("per_page")))
        .and_then(|s| s.parse::<u64>().ok())
        .filter(|&n| n >= 1);

    let cursor = get_first(&key_for("cursor")).filter(|s| !s.is_empty());
    let view_id = get_first(&key_for("view")).filter(|s| !s.is_empty());

    let filter_prefix = if is_default {
        "filters[".to_owned()
    } else {
        format!("{table_name}[filters][")
    };

    // Preserve first-seen insertion order while accumulating array values
    let mut order: Vec<String> = Vec::new();
    let mut clauses: BTreeMap<String, String> = BTreeMap::new();
    let mut scalars: BTreeMap<String, String> = BTreeMap::new();
    let mut arrays: BTreeMap<String, Vec<String>> = BTreeMap::new();

    for (k, v) in &pairs {
        let Some(rest) = k.strip_prefix(&filter_prefix) else {
            continue;
        };
        let Some(close_idx) = rest.find(']') else {
            continue;
        };
        let attr = &rest[..close_idx];
        let tail = &rest[close_idx + 1..];
        if attr.is_empty() {
            continue;
        }
        if !order.iter().any(|a| a == attr) {
            order.push(attr.to_owned());
        }

        if tail == "[clause]" {
            clauses.insert(attr.to_owned(), v.clone());
        } else if tail == "[value]" {
            scalars.insert(attr.to_owned(), v.clone());
        } else if tail == "[value][]" || is_indexed_value_tail(tail) {
            arrays.entry(attr.to_owned()).or_default().push(v.clone());
        }
    }

    let filters = order
        .into_iter()
        .map(|attribute| {
            let c = clauses
                .remove(&attribute)
                .unwrap_or_else(|| clause::EQUALS.to_owned());
            let value = if let Some(arr) = arrays.remove(&attribute) {
                Value::Array(arr.into_iter().map(Value::String).collect())
            } else if let Some(s) = scalars.remove(&attribute) {
                Value::String(s)
            } else {
                Value::Null
            };
            ActiveFilter {
                attribute,
                clause: c,
                value,
            }
        })
        .collect();

    ParsedQueryState {
        search,
        sort,
        filters,
        columns,
        page,
        per_page,
        cursor,
        view_id,
    }
}

pub fn parse_sort_param(raw: &str) -> Vec<SortEntry> {
    raw.split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .filter_map(|part| {
            if let Some(attr) = part.strip_prefix('-') {
                if attr.is_empty() {
                    None
                } else {
                    Some(SortEntry {
                        attribute: attr.to_owned(),
                        direction: "desc".to_owned(),
                    })
                }
            } else {
                Some(SortEntry {
                    attribute: part.to_owned(),
                    direction: "asc".to_owned(),
                })
            }
        })
        .collect()
}

fn is_indexed_value_tail(tail: &str) -> bool {
    let Some(inner) = tail.strip_prefix("[value][").and_then(|s| s.strip_suffix(']')) else {
        return false;
    };
    !inner.is_empty() && inner.chars().all(|c| c.is_ascii_digit())
}
