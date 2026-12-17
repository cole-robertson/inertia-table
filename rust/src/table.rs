use std::collections::BTreeMap;
use std::sync::Arc;

use serde_json::{Value, json};

use crate::clause;
use crate::export::{render_csv, value_to_display_string};
use crate::protocol::*;
use crate::sql::{ColumnSqlSpec, FilterSqlSpec, SqlDialect, SqlParam, compile_order_by, compile_where};
use crate::state::{parse_sort_param, parse_table_query};
use crate::views::ViewsStore;

#[derive(Clone, Debug)]
pub struct ColumnBuilder {
    pub col: TableColumn,
    pub sql_expr: String,
    pub search_map: Option<BTreeMap<String, String>>,
    pub sort_priority: Option<Vec<String>>,
    pub exclude_from_export: bool,
    pub export_only: bool,
}

impl ColumnBuilder {
    fn base(attribute: impl Into<String>, header: Option<&str>, column_type: &str) -> Self {
        let attr = attribute.into();
        let title = header
            .map(str::to_owned)
            .unwrap_or_else(|| titleize(&attr));
        let alignment = if column_type == "numeric" || column_type == "action" {
            Alignment::Right
        } else {
            Alignment::Left
        };
        let is_action = column_type == "action";
        Self {
            sql_expr: attr.clone(),
            search_map: None,
            sort_priority: None,
            exclude_from_export: is_action,
            export_only: false,
            col: TableColumn {
                attribute: attr,
                header: title,
                column_type: column_type.to_owned(),
                sortable: false,
                searchable: false,
                toggleable: !is_action,
                visible: true,
                hidden: false,
                alignment,
                wrap: false,
                truncate: false,
                tooltip: None,
                header_class: None,
                cell_class: None,
                stickable: false,
                sticky: false,
                resizable: !is_action,
                min_width: None,
                max_width: None,
                reorderable: !is_action,
                as_dropdown: if is_action {
                    Some(Value::String("auto".to_owned()))
                } else {
                    None
                },
                editable: None,
                aggregate: None,
                badge_variants: None,
                meta: BTreeMap::new(),
            },
        }
    }

    pub fn text(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "text")
    }

    pub fn numeric(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "numeric")
    }

    pub fn date(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "date")
    }

    pub fn datetime(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "datetime")
    }

    pub fn boolean(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "boolean")
    }

    pub fn badge(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "badge")
    }

    pub fn image(attribute: impl Into<String>, header: impl Into<String>) -> Self {
        Self::base(attribute, Some(&header.into()), "image")
    }

    pub fn action() -> Self {
        Self::base("actions", Some(""), "action")
    }

    pub fn custom(attribute: impl Into<String>, header: impl Into<String>, column_type: &str) -> Self {
        Self::base(attribute, Some(&header.into()), column_type)
    }

    pub fn sql_expr(mut self, expr: impl Into<String>) -> Self {
        self.sql_expr = expr.into();
        self
    }

    pub fn sortable(mut self) -> Self {
        self.col.sortable = true;
        self
    }

    pub fn searchable(mut self) -> Self {
        self.col.searchable = true;
        self
    }

    pub fn not_toggleable(mut self) -> Self {
        self.col.toggleable = false;
        self
    }

    pub fn hidden(mut self) -> Self {
        self.col.visible = false;
        self.col.hidden = true;
        self
    }

    pub fn alignment(mut self, alignment: Alignment) -> Self {
        self.col.alignment = alignment;
        self
    }

    pub fn wrap(mut self) -> Self {
        self.col.wrap = true;
        self
    }

    pub fn truncate(mut self) -> Self {
        self.col.truncate = true;
        self
    }

    pub fn tooltip(mut self, text: impl Into<String>) -> Self {
        self.col.tooltip = Some(text.into());
        self
    }

    pub fn stickable(mut self) -> Self {
        self.col.stickable = true;
        self
    }

    pub fn sticky(mut self) -> Self {
        self.col.stickable = true;
        self.col.sticky = true;
        self
    }

    pub fn min_width(mut self, px: u32) -> Self {
        self.col.min_width = Some(px);
        self
    }

    pub fn max_width(mut self, px: u32) -> Self {
        self.col.max_width = Some(px);
        self
    }

    pub fn aggregate(mut self, kind: &str, scope: &str) -> Self {
        self.col.aggregate = Some(ColumnAggregate {
            kind: kind.to_owned(),
            scope: scope.to_owned(),
        });
        self
    }

    pub fn badge_variant(
        mut self,
        value: impl Into<String>,
        variant: Variant,
        label: Option<&str>,
    ) -> Self {
        self.col
            .badge_variants
            .get_or_insert_with(BTreeMap::new)
            .insert(
                value.into(),
                BadgeStyle {
                    variant,
                    label: label.map(str::to_owned),
                    icon: None,
                },
            );
        self
    }

    pub fn sort_using_priority(mut self, values: &[&str]) -> Self {
        self.sort_priority = Some(values.iter().map(|s| (*s).to_owned()).collect());
        self
    }

    pub fn search_using_map(mut self, map: BTreeMap<String, String>) -> Self {
        self.search_map = Some(map);
        self
    }

    pub fn editable(mut self, editor: &str, required: bool) -> Self {
        self.col.editable = Some(ColumnEditor {
            editor: editor.to_owned(),
            options: None,
            multiple: false,
            required,
            placeholder: None,
            step: None,
            min: None,
            max: None,
        });
        self
    }

    pub fn editable_dropdown(mut self, options: Vec<SelectOption>, required: bool) -> Self {
        self.col.editable = Some(ColumnEditor {
            editor: "dropdown".to_owned(),
            options: Some(options),
            multiple: false,
            required,
            placeholder: None,
            step: None,
            min: None,
            max: None,
        });
        self
    }

    pub fn exclude_from_export(mut self) -> Self {
        self.exclude_from_export = true;
        self
    }

    pub fn export_only(mut self) -> Self {
        self.export_only = true;
        self.col.visible = false;
        self.col.toggleable = false;
        self
    }

    pub fn meta(mut self, key: impl Into<String>, val: Value) -> Self {
        self.col.meta.insert(key.into(), val);
        self
    }
}

#[derive(Clone, Debug)]
pub struct FilterBuilder {
    pub filter: TableFilter,
    pub sql_expr: String,
}

impl FilterBuilder {
    fn base(attribute: impl Into<String>, label: impl Into<String>, filter_type: &str, clauses: Vec<String>) -> Self {
        let attr = attribute.into();
        let default_clause = clauses.first().cloned().unwrap_or_else(|| clause::EQUALS.to_owned());
        Self {
            sql_expr: attr.clone(),
            filter: TableFilter {
                attribute: attr,
                label: label.into(),
                filter_type: filter_type.to_owned(),
                clauses,
                default_clause,
                nullable: false,
                options: None,
                lazy_options: false,
                multiple: filter_type == "set",
                include_time: false,
                presets: Vec::new(),
                timezone: None,
                search_key: None,
                meta: BTreeMap::new(),
            },
        }
    }

    pub fn text(attribute: impl Into<String>, label: impl Into<String>) -> Self {
        Self::base(attribute, label, "text", clause::text_defaults())
    }

    pub fn numeric(attribute: impl Into<String>, label: impl Into<String>) -> Self {
        Self::base(attribute, label, "numeric", clause::numeric_defaults())
    }

    pub fn set(
        attribute: impl Into<String>,
        label: impl Into<String>,
        options: Vec<SelectOption>,
    ) -> Self {
        let mut b = Self::base(attribute, label, "set", clause::set_defaults());
        b.filter.options = Some(options);
        b
    }

    pub fn date(attribute: impl Into<String>, label: impl Into<String>) -> Self {
        Self::base(attribute, label, "date", clause::date_defaults())
    }

    pub fn boolean(attribute: impl Into<String>, label: impl Into<String>) -> Self {
        Self::base(attribute, label, "boolean", clause::boolean_defaults())
    }

    pub fn sql_expr(mut self, expr: impl Into<String>) -> Self {
        self.sql_expr = expr.into();
        self
    }

    pub fn nullable(mut self) -> Self {
        self.filter.nullable = true;
        if !self.filter.clauses.iter().any(|c| c == clause::IS_SET) {
            self.filter.clauses.push(clause::IS_SET.to_owned());
        }
        if !self.filter.clauses.iter().any(|c| c == clause::IS_NOT_SET) {
            self.filter.clauses.push(clause::IS_NOT_SET.to_owned());
        }
        self
    }

    pub fn search_key(mut self, key: impl Into<String>) -> Self {
        self.filter.search_key = Some(key.into());
        self
    }

    pub fn lazy(mut self) -> Self {
        self.filter.lazy_options = true;
        self.filter.options = Some(Vec::new());
        self
    }
}

pub struct TableBuilder {
    pub name: String,
    pub primary_key: String,
    pub prop_name: Option<String>,
    pub reload_props: Vec<String>,
    pub columns: Vec<ColumnBuilder>,
    pub filters: Vec<FilterBuilder>,
    pub actions: Vec<TableAction>,
    pub exports: Vec<TableExport>,
    pub default_sort: Vec<SortEntry>,
    pub per_page_options: Vec<u64>,
    pub default_per_page: u64,
    pub pagination: bool,
    pub pagination_type: PaginationType,
    pub infinite_scroll: Value,
    pub multi_sort: bool,
    pub sticky_header: bool,
    pub reorderable_columns: bool,
    pub resizable_columns: bool,
    pub expandable: bool,
    pub search_syntax: bool,
    pub search_autofocus: bool,
    pub remember_state_key: Option<String>,
    pub empty_state: Option<TableEmptyState>,
    pub views_store: Option<Arc<dyn ViewsStore>>,
    pub endpoints: TableEndpoints,
    pub fallback_order_sql: String,
    pub base_where_sql: Vec<String>,
}

impl TableBuilder {
    pub fn new(primary_key: impl Into<String>) -> Self {
        Self {
            name: "default".to_owned(),
            primary_key: primary_key.into(),
            prop_name: None,
            reload_props: Vec::new(),
            columns: Vec::new(),
            filters: Vec::new(),
            actions: Vec::new(),
            exports: Vec::new(),
            default_sort: Vec::new(),
            per_page_options: vec![15, 30, 50, 100],
            default_per_page: 15,
            pagination: true,
            pagination_type: PaginationType::Full,
            infinite_scroll: Value::Bool(false),
            multi_sort: true,
            sticky_header: false,
            reorderable_columns: false,
            resizable_columns: false,
            expandable: false,
            search_syntax: false,
            search_autofocus: false,
            remember_state_key: None,
            empty_state: Some(TableEmptyState {
                title: "No results found".to_owned(),
                message: None,
                icon: Value::String("inbox".to_owned()),
                actions: Vec::new(),
                data_attributes: BTreeMap::new(),
                meta: BTreeMap::new(),
            }),
            views_store: None,
            endpoints: TableEndpoints::default(),
            fallback_order_sql: String::new(),
            base_where_sql: Vec::new(),
        }
    }

    pub fn as_name(mut self, name: impl Into<String>) -> Self {
        self.name = name.into();
        self
    }

    pub fn prop_name(mut self, prop: impl Into<String>) -> Self {
        self.prop_name = Some(prop.into());
        self
    }

    pub fn reload_props(mut self, props: Vec<String>) -> Self {
        self.reload_props = props;
        self
    }

    pub fn columns(mut self, cols: Vec<ColumnBuilder>) -> Self {
        self.columns = cols;
        self
    }

    pub fn filters(mut self, filters: Vec<FilterBuilder>) -> Self {
        self.filters = filters;
        self
    }

    pub fn actions(mut self, actions: Vec<TableAction>) -> Self {
        self.actions = actions;
        self
    }

    pub fn exports(mut self, exports: Vec<TableExport>) -> Self {
        self.exports = exports;
        self
    }

    pub fn default_sort(mut self, sort_spec: &str) -> Self {
        self.default_sort = parse_sort_param(sort_spec);
        self
    }

    pub fn per_page_options(mut self, opts: Vec<u64>) -> Self {
        if let Some(&first) = opts.first() {
            self.default_per_page = first;
        }
        self.per_page_options = opts;
        self
    }

    pub fn default_per_page(mut self, n: u64) -> Self {
        self.default_per_page = n;
        self
    }

    pub fn pagination_type(mut self, pt: PaginationType) -> Self {
        self.pagination_type = pt;
        self
    }

    pub fn sticky_header(mut self, flag: bool) -> Self {
        self.sticky_header = flag;
        self
    }

    pub fn reorderable_columns(mut self, flag: bool) -> Self {
        self.reorderable_columns = flag;
        self
    }

    pub fn resizable_columns(mut self, flag: bool) -> Self {
        self.resizable_columns = flag;
        self
    }

    pub fn search_syntax(mut self, flag: bool) -> Self {
        self.search_syntax = flag;
        self
    }

    pub fn expandable(mut self, flag: bool) -> Self {
        self.expandable = flag;
        self
    }

    pub fn empty_state(mut self, title: impl Into<String>, message: Option<&str>) -> Self {
        self.empty_state = Some(TableEmptyState {
            title: title.into(),
            message: message.map(str::to_owned),
            icon: Value::String("inbox".to_owned()),
            actions: Vec::new(),
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        });
        self
    }

    pub fn views(mut self, store: Arc<dyn ViewsStore>) -> Self {
        self.views_store = Some(store);
        self
    }

    pub fn endpoints(mut self, endpoints: TableEndpoints) -> Self {
        self.endpoints = endpoints;
        self
    }

    pub fn fallback_order_sql(mut self, order: impl Into<String>) -> Self {
        self.fallback_order_sql = order.into();
        self
    }

    pub fn base_where(mut self, condition: impl Into<String>) -> Self {
        self.base_where_sql.push(condition.into());
        self
    }

    pub fn column_sql_specs(&self) -> Vec<ColumnSqlSpec> {
        self.columns
            .iter()
            .map(|c| ColumnSqlSpec {
                attribute: c.col.attribute.clone(),
                sql_expr: c.sql_expr.clone(),
                sortable: c.col.sortable,
                searchable: c.col.searchable,
                search_map: c.search_map.clone(),
                sort_priority: c.sort_priority.clone(),
            })
            .collect()
    }

    pub fn filter_sql_specs(&self) -> Vec<FilterSqlSpec> {
        self.filters
            .iter()
            .map(|f| FilterSqlSpec {
                attribute: f.filter.attribute.clone(),
                sql_expr: f.sql_expr.clone(),
                filter_type: f.filter.filter_type.clone(),
                search_key: f.filter.search_key.clone(),
            })
            .collect()
    }

    /// Exports rows as CSV with formula-injection protection enabled by default.
    pub fn export_csv(&self, rows: &[Value], allow_formulas: bool) -> String {
        let export_cols: Vec<&ColumnBuilder> = self
            .columns
            .iter()
            .filter(|c| !c.exclude_from_export)
            .collect();
        let headers: Vec<String> = export_cols.iter().map(|c| c.col.header.clone()).collect();
        let body: Vec<Vec<String>> = rows
            .iter()
            .map(|row| {
                export_cols
                    .iter()
                    .map(|c| {
                        let v = row.get(&c.col.attribute).unwrap_or(&Value::Null);
                        value_to_display_string(v)
                    })
                    .collect()
            })
            .collect();
        render_csv(&headers, &body, allow_formulas)
    }

    /// Builds a complete `TableResource<Value>` from an in-memory dataset (useful for
    /// tests, cached collections, and API-backed tables).
    pub fn build_from_rows(
        &self,
        all_rows: Vec<Value>,
        query_string: &str,
        path: Option<&str>,
        row_meta_fn: impl Fn(&Value) -> TableRowMeta,
    ) -> TableResource<Value> {
        let parsed = parse_table_query(query_string, &self.name);
        let ui_cols: Vec<&ColumnBuilder> = self.columns.iter().filter(|c| !c.export_only).collect();
        let default_cols: Vec<String> = ui_cols
            .iter()
            .filter(|c| c.col.visible)
            .map(|c| c.col.attribute.clone())
            .collect();

        let per_page = parsed
            .per_page
            .filter(|p| self.per_page_options.contains(p))
            .unwrap_or(self.default_per_page);
        let sort = if parsed.sort.is_empty() {
            self.default_sort.clone()
        } else {
            parsed.sort.clone()
        };
        let visible_cols = if parsed.columns.is_empty() {
            default_cols.clone()
        } else {
            parsed.columns.clone()
        };

        let searchable_attrs: Vec<String> = ui_cols
            .iter()
            .filter(|c| c.col.searchable)
            .map(|c| c.col.attribute.clone())
            .collect();

        // Filter & search in-memory
        let mut filtered: Vec<Value> = all_rows
            .into_iter()
            .filter(|row| {
                if !parsed.search.trim().is_empty() && !searchable_attrs.is_empty() {
                    let needle = parsed.search.trim().to_ascii_lowercase();
                    let matches_any = searchable_attrs.iter().any(|attr| {
                        row.get(attr)
                            .map(value_to_display_string)
                            .unwrap_or_default()
                            .to_ascii_lowercase()
                            .contains(&needle)
                    });
                    if !matches_any {
                        return false;
                    }
                }
                for af in &parsed.filters {
                    let val = row.get(&af.attribute).unwrap_or(&Value::Null);
                    if !matches_in_memory_filter(val, &af.clause, &af.value) {
                        return false;
                    }
                }
                true
            })
            .collect();

        // Sort in-memory
        let sort_limit = if self.multi_sort { sort.len() } else { sort.len().min(1) };
        if sort_limit > 0 {
            let active_sorts = &sort[..sort_limit];
            filtered.sort_by(|a, b| {
                for s in active_sorts {
                    let av = a.get(&s.attribute).map(value_to_display_string).unwrap_or_default();
                    let bv = b.get(&s.attribute).map(value_to_display_string).unwrap_or_default();
                    let ord = match (av.parse::<f64>(), bv.parse::<f64>()) {
                        (Ok(an), Ok(bn)) => an.partial_cmp(&bn).unwrap_or(std::cmp::Ordering::Equal),
                        _ => av.to_ascii_lowercase().cmp(&bv.to_ascii_lowercase()),
                    };
                    let directed = if s.direction == "desc" { ord.reverse() } else { ord };
                    if directed != std::cmp::Ordering::Equal {
                        return directed;
                    }
                }
                std::cmp::Ordering::Equal
            });
        }

        let total = filtered.len() as u64;
        let last_page = ((total as f64) / (per_page.max(1) as f64)).ceil().max(1.0) as u64;
        let current_page = parsed.page.clamp(1, last_page);
        let offset = ((current_page - 1) * per_page) as usize;
        let page_rows: Vec<Value> = if self.pagination {
            filtered.iter().skip(offset).take(per_page as usize).cloned().collect()
        } else {
            filtered.clone()
        };

        let aggregates = compute_in_memory_aggregates(&ui_cols, &visible_cols, &filtered, &page_rows);

        self.assemble_resource(
            page_rows,
            total,
            current_page,
            last_page,
            per_page,
            path,
            TableState {
                search: parsed.search,
                sort,
                filters: parsed.filters,
                columns: visible_cols,
                page: current_page,
                per_page,
                cursor: parsed.cursor,
                view_id: parsed.view_id.map(Value::String),
            },
            default_cols,
            aggregates,
            None,
            row_meta_fn,
        )
    }

    /// Executes the table directly against a `laravel::db::Connection` using safe
    /// parameterized SQL for search, Power Search, filters, multi-sort, pagination,
    /// and SQL footer aggregates!
    #[cfg(any(feature = "sqlite", feature = "postgres"))]
    #[allow(clippy::too_many_arguments)]
    pub async fn execute_sql<R, FRow, FMeta>(
        &self,
        conn: &laravel::db::Connection,
        from_clause: &str,
        select_columns: &str,
        query_string: &str,
        path: Option<&str>,
        to_json: FRow,
        row_meta_fn: FMeta,
    ) -> laravel::Result<TableResource<Value>>
    where
        R: laravel::db::FromRow,
        FRow: Fn(&R) -> Value,
        FMeta: Fn(&Value) -> TableRowMeta,
    {
        use laravel::db::{AssertSqlSafe, Driver};

        let dialect = match conn.driver() {
            Driver::Postgres => SqlDialect::Postgres,
            Driver::MySql | Driver::MariaDb => SqlDialect::Mysql,
            Driver::Sqlite => SqlDialect::Sqlite,
        };

        let parsed = parse_table_query(query_string, &self.name);
        let ui_cols: Vec<&ColumnBuilder> = self.columns.iter().filter(|c| !c.export_only).collect();
        let default_cols: Vec<String> = ui_cols
            .iter()
            .filter(|c| c.col.visible)
            .map(|c| c.col.attribute.clone())
            .collect();

        let per_page = parsed
            .per_page
            .filter(|p| self.per_page_options.contains(p))
            .unwrap_or(self.default_per_page);
        let sort = if parsed.sort.is_empty() {
            self.default_sort.clone()
        } else {
            parsed.sort.clone()
        };
        let visible_cols = if parsed.columns.is_empty() {
            default_cols.clone()
        } else {
            parsed.columns.clone()
        };

        let col_specs = self.column_sql_specs();
        let filter_specs = self.filter_sql_specs();
        let compiled = compile_where(
            dialect,
            &parsed.search,
            self.search_syntax,
            &parsed.filters,
            &col_specs,
            &filter_specs,
            &self.base_where_sql,
        );
        let order_sql = compile_order_by(&sort, &col_specs, self.multi_sort, &self.fallback_order_sql);

        let bind_all = |mut q: laravel::db::Query<'static>, params: &[SqlParam]| {
            for p in params {
                q = match p {
                    SqlParam::Text(s) => q.bind(s.clone()),
                    SqlParam::Int(i) => q.bind(*i),
                    SqlParam::Float(f) => q.bind(*f),
                    SqlParam::Bool(b) => q.bind(*b),
                    SqlParam::Null => q.bind(Option::<String>::None),
                };
            }
            q
        };

        // 1. Count total matching rows
        let count_sql = format!("SELECT COUNT(*) FROM {from_clause} {}", compiled.sql);
        let total: i64 = bind_all(conn.query(AssertSqlSafe(count_sql)), &compiled.params)
            .scalar::<i64>()
            .await?
            .unwrap_or(0);
        let total_u64 = total.max(0) as u64;

        let last_page = ((total_u64 as f64) / (per_page.max(1) as f64))
            .ceil()
            .max(1.0) as u64;
        let current_page = parsed.page.clamp(1, last_page);
        let offset = (current_page - 1) * per_page;

        // 2. Fetch page rows
        let limit_sql = if self.pagination {
            format!("LIMIT {per_page} OFFSET {offset}")
        } else {
            String::new()
        };
        let select_sql = format!(
            "SELECT {select_columns} FROM {from_clause} {} {order_sql} {limit_sql}",
            compiled.sql
        );
        let rows_raw: Vec<R> = bind_all(conn.query(AssertSqlSafe(select_sql)), &compiled.params)
            .select_as::<R>()
            .await?;
        let page_rows: Vec<Value> = rows_raw.iter().map(to_json).collect();

        // 3. Footer aggregates (filtered SQL or page-scope)
        let mut aggregates = BTreeMap::new();
        for col in &ui_cols {
            if col.col.toggleable && !visible_cols.contains(&col.col.attribute) {
                continue;
            }
            let Some(ref agg) = col.col.aggregate else {
                continue;
            };
            if agg.scope == "page" {
                let page_agg = compute_single_in_memory_agg(&page_rows, &col.col.attribute, &agg.kind);
                aggregates.insert(col.col.attribute.clone(), page_agg);
            } else {
                let fn_sql = match agg.kind.as_str() {
                    "sum" => format!("COALESCE(SUM({}), 0)", col.sql_expr),
                    "avg" => format!("AVG({})", col.sql_expr),
                    "min" => format!("MIN({})", col.sql_expr),
                    "max" => format!("MAX({})", col.sql_expr),
                    "count" => format!("COUNT({})", col.sql_expr),
                    _ => continue,
                };
                let agg_sql = format!("SELECT CAST({fn_sql} AS TEXT) FROM {from_clause} {}", compiled.sql);
                let val_str: Option<String> =
                    bind_all(conn.query(AssertSqlSafe(agg_sql)), &compiled.params)
                        .scalar::<Option<String>>()
                        .await?
                        .flatten();
                let formatted = val_str.clone().unwrap_or_else(|| "—".to_owned());
                let json_val = val_str
                    .as_deref()
                    .and_then(|s| {
                        s.parse::<i64>()
                            .map(Value::from)
                            .ok()
                            .or_else(|| s.parse::<f64>().ok().and_then(serde_json::Number::from_f64).map(Value::Number))
                    })
                    .unwrap_or_else(|| val_str.map(Value::String).unwrap_or(Value::Null));
                aggregates.insert(
                    col.col.attribute.clone(),
                    TableAggregateResult {
                        value: json_val,
                        formatted,
                    },
                );
            }
        }

        let syntax_payload = if self.search_syntax {
            Some(TableSearchSyntax {
                enabled: true,
                help: true,
                keys: self
                    .filters
                    .iter()
                    .map(|f| {
                        let k = f
                            .filter
                            .search_key
                            .clone()
                            .unwrap_or_else(|| f.filter.attribute.clone());
                        SearchSyntaxKey {
                            key: k.clone(),
                            label: f.filter.label.clone(),
                            key_type: f.filter.filter_type.clone(),
                            examples: vec![format!("{k}:...")],
                        }
                    })
                    .collect(),
                tokens: compiled
                    .search_syntax
                    .as_ref()
                    .map(|s| s.tokens.clone())
                    .unwrap_or_default(),
                diagnostics: compiled
                    .search_syntax
                    .as_ref()
                    .map(|s| s.diagnostics.clone())
                    .unwrap_or_default(),
            })
        } else {
            None
        };

        Ok(self.assemble_resource(
            page_rows,
            total_u64,
            current_page,
            last_page,
            per_page,
            path,
            TableState {
                search: parsed.search,
                sort,
                filters: parsed.filters,
                columns: visible_cols,
                page: current_page,
                per_page,
                cursor: parsed.cursor,
                view_id: parsed.view_id.map(Value::String),
            },
            default_cols,
            aggregates,
            syntax_payload,
            row_meta_fn,
        ))
    }

    #[allow(clippy::too_many_arguments)]
    fn assemble_resource(
        &self,
        page_rows: Vec<Value>,
        total: u64,
        current_page: u64,
        last_page: u64,
        per_page: u64,
        path: Option<&str>,
        state: TableState,
        default_cols: Vec<String>,
        aggregates: BTreeMap<String, TableAggregateResult>,
        search_syntax: Option<TableSearchSyntax>,
        row_meta_fn: impl Fn(&Value) -> TableRowMeta,
    ) -> TableResource<Value> {
        let ui_cols: Vec<TableColumn> = self
            .columns
            .iter()
            .filter(|c| !c.export_only)
            .map(|c| c.col.clone())
            .collect();
        let searchable: Vec<String> = ui_cols
            .iter()
            .filter(|c| c.searchable)
            .map(|c| c.attribute.clone())
            .collect();
        let selectable = self.actions.iter().any(|a| a.as_bulk_action)
            || self.exports.iter().any(|e| e.selected_only);

        let mut row_meta = BTreeMap::new();
        for row in &page_rows {
            let key = row
                .get(&self.primary_key)
                .map(value_to_display_string)
                .unwrap_or_default();
            if !key.is_empty() {
                row_meta.insert(key, row_meta_fn(row));
            }
        }

        let offset = (current_page.saturating_sub(1)) * per_page;
        let from = if page_rows.is_empty() { None } else { Some(offset + 1) };
        let to = if page_rows.is_empty() {
            None
        } else {
            Some(offset + page_rows.len() as u64)
        };

        let views = self.views_store.as_ref().map(|store| TableViewsConfig {
            enabled: true,
            items: store.list(&self.name, None),
            active_id: state.view_id.clone(),
            allow_create: true,
            allow_delete: true,
            allow_default: true,
        });

        TableResource {
            version: 1,
            name: self.name.clone(),
            primary_key: self.primary_key.clone(),
            prop_name: self.prop_name.clone(),
            reload_props: self.reload_props.clone(),
            columns: ui_cols,
            filters: self.filters.iter().map(|f| f.filter.clone()).collect(),
            actions: self.actions.clone(),
            exports: self.exports.clone(),
            views,
            empty_state: self.empty_state.clone(),
            results: TableResults {
                data: page_rows,
                current_page: Some(current_page),
                last_page: Some(last_page),
                per_page,
                total: Some(total),
                from,
                to,
                has_more: Some(current_page < last_page),
                next_cursor: None,
                prev_cursor: None,
                path: path.map(str::to_owned),
                links: Vec::new(),
            },
            aggregates,
            state,
            defaults: TableDefaults {
                sort: self.default_sort.clone(),
                columns: default_cols,
                per_page: self.default_per_page,
                filters: Vec::new(),
            },
            search: searchable,
            search_autofocus: self.search_autofocus,
            search_syntax,
            multi_sort: self.multi_sort,
            pagination: self.pagination,
            pagination_type: if self.pagination {
                Some(self.pagination_type.clone())
            } else {
                None
            },
            infinite_scroll: self.infinite_scroll.clone(),
            per_page_options: self.per_page_options.clone(),
            scroll_position_after_page_change: ScrollPosition::TopOfTable,
            sticky_header: self.sticky_header,
            reorderable_columns: self.reorderable_columns,
            resizable_columns: self.resizable_columns,
            expandable: self.expandable,
            selectable,
            bulk_selection_type: BulkSelectionType::All,
            remember_state_key: self.remember_state_key.clone(),
            endpoints: self.endpoints.clone(),
            row_meta,
            part_classes: BTreeMap::new(),
            meta: BTreeMap::new(),
        }
    }
}

fn titleize(attr: &str) -> String {
    attr.split('.')
        .next_back()
        .unwrap_or(attr)
        .split('_')
        .filter(|s| !s.is_empty())
        .map(|word| {
            let mut chars = word.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn matches_in_memory_filter(cell: &Value, c: &str, target: &Value) -> bool {
    let cell_str = value_to_display_string(cell).to_ascii_lowercase();
    let target_str = value_to_display_string(target).to_ascii_lowercase();
    match c {
        clause::IS_SET => !cell.is_null() && !cell_str.is_empty(),
        clause::IS_NOT_SET => cell.is_null() || cell_str.is_empty(),
        clause::EQUALS => cell_str == target_str,
        clause::NOT_EQUALS => cell_str != target_str,
        clause::CONTAINS => cell_str.contains(&target_str),
        clause::NOT_CONTAINS => !cell_str.contains(&target_str),
        clause::STARTS_WITH => cell_str.starts_with(&target_str),
        clause::ENDS_WITH => cell_str.ends_with(&target_str),
        clause::GREATER_THAN | clause::AFTER => {
            compare_values(cell, target) == Some(std::cmp::Ordering::Greater)
        }
        clause::GREATER_THAN_OR_EQUAL | clause::ON_OR_AFTER => {
            matches!(
                compare_values(cell, target),
                Some(std::cmp::Ordering::Greater | std::cmp::Ordering::Equal)
            )
        }
        clause::LESS_THAN | clause::BEFORE => {
            compare_values(cell, target) == Some(std::cmp::Ordering::Less)
        }
        clause::LESS_THAN_OR_EQUAL | clause::ON_OR_BEFORE => {
            matches!(
                compare_values(cell, target),
                Some(std::cmp::Ordering::Less | std::cmp::Ordering::Equal)
            )
        }
        clause::IN => match target {
            Value::Array(arr) => arr
                .iter()
                .any(|v| value_to_display_string(v).eq_ignore_ascii_case(&cell_str)),
            _ => cell_str == target_str,
        },
        clause::NOT_IN => match target {
            Value::Array(arr) => !arr
                .iter()
                .any(|v| value_to_display_string(v).eq_ignore_ascii_case(&cell_str)),
            _ => cell_str != target_str,
        },
        _ => true,
    }
}

fn compare_values(a: &Value, b: &Value) -> Option<std::cmp::Ordering> {
    let as_ = value_to_display_string(a);
    let bs_ = value_to_display_string(b);
    if let (Ok(an), Ok(bn)) = (as_.parse::<f64>(), bs_.parse::<f64>()) {
        an.partial_cmp(&bn)
    } else {
        Some(as_.cmp(&bs_))
    }
}

fn compute_in_memory_aggregates(
    ui_cols: &[&ColumnBuilder],
    visible_cols: &[String],
    filtered: &[Value],
    page_rows: &[Value],
) -> BTreeMap<String, TableAggregateResult> {
    let mut out = BTreeMap::new();
    for col in ui_cols {
        if col.col.toggleable && !visible_cols.contains(&col.col.attribute) {
            continue;
        }
        let Some(ref agg) = col.col.aggregate else {
            continue;
        };
        let slice = if agg.scope == "page" { page_rows } else { filtered };
        out.insert(
            col.col.attribute.clone(),
            compute_single_in_memory_agg(slice, &col.col.attribute, &agg.kind),
        );
    }
    out
}

fn compute_single_in_memory_agg(
    rows: &[Value],
    attr: &str,
    kind: &str,
) -> TableAggregateResult {
    let nums: Vec<f64> = rows
        .iter()
        .filter_map(|r| r.get(attr))
        .filter_map(|v| v.as_f64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
        .collect();
    match kind {
        "count" => {
            let n = rows.iter().filter(|r| r.get(attr).is_some_and(|v| !v.is_null())).count();
            TableAggregateResult {
                value: json!(n),
                formatted: n.to_string(),
            }
        }
        "sum" => {
            let sum: f64 = nums.iter().sum();
            let formatted = if sum.fract() == 0.0 {
                format!("{}", sum as i64)
            } else {
                format!("{sum:.2}")
            };
            TableAggregateResult {
                value: json!(sum),
                formatted,
            }
        }
        "avg" if !nums.is_empty() => {
            let avg = nums.iter().sum::<f64>() / (nums.len() as f64);
            TableAggregateResult {
                value: json!(avg),
                formatted: format!("{avg:.2}"),
            }
        }
        "min" if !nums.is_empty() => {
            let min = nums.into_iter().fold(f64::INFINITY, f64::min);
            TableAggregateResult {
                value: json!(min),
                formatted: min.to_string(),
            }
        }
        "max" if !nums.is_empty() => {
            let max = nums.into_iter().fold(f64::NEG_INFINITY, f64::max);
            TableAggregateResult {
                value: json!(max),
                formatted: max.to_string(),
            }
        }
        _ => TableAggregateResult {
            value: Value::Null,
            formatted: "—".to_owned(),
        },
    }
}
