use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Alignment {
    Left,
    Center,
    Right,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Variant {
    Default,
    Primary,
    Secondary,
    Info,
    Success,
    Warning,
    Danger,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PaginationType {
    Full,
    Simple,
    Cursor,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ScrollPosition {
    #[serde(rename = "topOfPage")]
    TopOfPage,
    #[serde(rename = "topOfTable")]
    TopOfTable,
    #[serde(rename = "preserve")]
    Preserve,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BulkSelectionType {
    Page,
    All,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SelectOption {
    pub value: String,
    pub label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub disabled: Option<bool>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ColumnEditor {
    pub editor: String,
    pub options: Option<Vec<SelectOption>>,
    pub multiple: bool,
    pub required: bool,
    pub placeholder: Option<String>,
    pub step: Option<Value>,
    pub min: Option<Value>,
    pub max: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ColumnAggregate {
    #[serde(rename = "type")]
    pub kind: String,
    pub scope: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct BadgeStyle {
    pub variant: Variant,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableColumn {
    pub attribute: String,
    pub header: String,
    #[serde(rename = "type")]
    pub column_type: String,
    pub sortable: bool,
    pub searchable: bool,
    pub toggleable: bool,
    pub visible: bool,
    pub hidden: bool,
    pub alignment: Alignment,
    pub wrap: bool,
    pub truncate: bool,
    pub tooltip: Option<String>,
    pub header_class: Option<String>,
    pub cell_class: Option<String>,
    pub stickable: bool,
    pub sticky: bool,
    pub resizable: bool,
    pub min_width: Option<u32>,
    pub max_width: Option<u32>,
    pub reorderable: bool,
    pub as_dropdown: Option<Value>,
    pub editable: Option<ColumnEditor>,
    pub aggregate: Option<ColumnAggregate>,
    pub badge_variants: Option<BTreeMap<String, BadgeStyle>>,
    pub meta: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct DatePreset {
    pub key: String,
    pub label: String,
    pub clause: String,
    pub value: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableFilter {
    pub attribute: String,
    pub label: String,
    #[serde(rename = "type")]
    pub filter_type: String,
    pub clauses: Vec<String>,
    pub default_clause: String,
    pub nullable: bool,
    pub options: Option<Vec<SelectOption>>,
    pub lazy_options: bool,
    pub multiple: bool,
    pub include_time: bool,
    pub presets: Vec<DatePreset>,
    pub timezone: Option<String>,
    pub search_key: Option<String>,
    pub meta: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionConfirm {
    pub title: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confirm_button: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cancel_button: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionField {
    pub name: String,
    pub label: String,
    #[serde(rename = "type")]
    pub field_type: String,
    pub required: bool,
    pub placeholder: Option<String>,
    pub options: Option<Vec<SelectOption>>,
    pub default_value: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RowUrl {
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub method: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preserve_scroll: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preserve_state: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prefetch: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub download: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub external: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub modal: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableAction {
    pub key: String,
    pub label: String,
    #[serde(rename = "type")]
    pub action_type: String,
    pub as_row_action: bool,
    pub as_bulk_action: bool,
    pub variant: Variant,
    pub as_button: bool,
    pub icon: Option<String>,
    pub tooltip: Option<String>,
    pub confirm: Option<ActionConfirm>,
    pub fields: Vec<ActionField>,
    pub method: String,
    pub prefetch: bool,
    pub download: bool,
    pub modal: Value,
    pub refresh: bool,
    pub data_attributes: BTreeMap<String, String>,
    pub meta: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableExport {
    pub key: String,
    pub label: String,
    pub format: String,
    pub filename: String,
    pub queued: bool,
    pub selected_only: bool,
    pub icon: Option<String>,
    pub data_attributes: BTreeMap<String, String>,
    pub meta: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedViewItem {
    pub id: Value,
    pub name: String,
    pub state: Value,
    pub is_default: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableViewsConfig {
    pub enabled: bool,
    pub items: Vec<SavedViewItem>,
    pub active_id: Option<Value>,
    pub allow_create: bool,
    pub allow_delete: bool,
    pub allow_default: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmptyStateAction {
    pub label: String,
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub variant: Option<Variant>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub modal: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub class_name: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableEmptyState {
    pub title: String,
    pub message: Option<String>,
    pub icon: Value,
    pub actions: Vec<EmptyStateAction>,
    pub data_attributes: BTreeMap<String, String>,
    pub meta: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableResults<T = Value> {
    pub data: Vec<T>,
    pub current_page: Option<u64>,
    pub last_page: Option<u64>,
    pub per_page: u64,
    pub total: Option<u64>,
    pub from: Option<u64>,
    pub to: Option<u64>,
    pub has_more: Option<bool>,
    pub next_cursor: Option<String>,
    pub prev_cursor: Option<String>,
    pub path: Option<String>,
    pub links: Vec<Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct TableAggregateResult {
    pub value: Value,
    pub formatted: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SortEntry {
    pub attribute: String,
    pub direction: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ActiveFilter {
    pub attribute: String,
    pub clause: String,
    pub value: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableState {
    pub search: String,
    pub sort: Vec<SortEntry>,
    pub filters: Vec<ActiveFilter>,
    pub columns: Vec<String>,
    pub page: u64,
    pub per_page: u64,
    pub cursor: Option<String>,
    pub view_id: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableDefaults {
    pub sort: Vec<SortEntry>,
    pub columns: Vec<String>,
    pub per_page: u64,
    pub filters: Vec<ActiveFilter>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct SearchSyntaxKey {
    pub key: String,
    pub label: String,
    #[serde(rename = "type")]
    pub key_type: String,
    pub examples: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct SearchSyntaxToken {
    pub raw: String,
    pub key: Option<String>,
    pub negated: bool,
    pub operator: Option<String>,
    pub value: Value,
    pub valid: bool,
    pub error: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct TableSearchSyntax {
    pub enabled: bool,
    pub help: bool,
    pub keys: Vec<SearchSyntaxKey>,
    pub tokens: Vec<SearchSyntaxToken>,
    pub diagnostics: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RowActionOverride {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub disabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hidden: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<RowUrl>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confirm: Option<ActionConfirm>,
}

#[derive(Clone, Debug, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableRowMeta {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<RowUrl>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cell_urls: Option<BTreeMap<String, RowUrl>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub images: Option<BTreeMap<String, Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub formatted: Option<BTreeMap<String, Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub badges: Option<BTreeMap<String, BadgeStyle>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub selectable: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expandable: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expanded_data: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub editable_columns: Option<BTreeMap<String, bool>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actions: Option<BTreeMap<String, RowActionOverride>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_attributes: Option<BTreeMap<String, String>>,
}

#[derive(Clone, Debug, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableEndpoints {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub edit: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expand: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub filter_options: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub export: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableResource<T = Value> {
    pub version: u8,
    pub name: String,
    pub primary_key: String,
    pub prop_name: Option<String>,
    pub reload_props: Vec<String>,
    pub columns: Vec<TableColumn>,
    pub filters: Vec<TableFilter>,
    pub actions: Vec<TableAction>,
    pub exports: Vec<TableExport>,
    pub views: Option<TableViewsConfig>,
    pub empty_state: Option<TableEmptyState>,
    pub results: TableResults<T>,
    pub aggregates: BTreeMap<String, TableAggregateResult>,
    pub state: TableState,
    pub defaults: TableDefaults,
    pub search: Vec<String>,
    pub search_autofocus: bool,
    pub search_syntax: Option<TableSearchSyntax>,
    pub multi_sort: bool,
    pub pagination: bool,
    pub pagination_type: Option<PaginationType>,
    pub infinite_scroll: Value,
    pub per_page_options: Vec<u64>,
    pub scroll_position_after_page_change: ScrollPosition,
    pub sticky_header: bool,
    pub reorderable_columns: bool,
    pub resizable_columns: bool,
    pub expandable: bool,
    pub selectable: bool,
    pub bulk_selection_type: BulkSelectionType,
    pub remember_state_key: Option<String>,
    pub endpoints: TableEndpoints,
    pub row_meta: BTreeMap<String, TableRowMeta>,
    pub part_classes: BTreeMap<String, String>,
    pub meta: BTreeMap<String, Value>,
}
