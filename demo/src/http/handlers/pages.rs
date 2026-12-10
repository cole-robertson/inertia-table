use std::collections::BTreeMap;

use laravel::db;
use laravel::http::Request;
use laravel::inertia::{self, Page, props};
use laravel_table::prelude::*;
use serde_json::{Value, json};

use crate::http::handlers::endpoints::{load_saved_views, signed_endpoints};

#[derive(db::FromRow)]
struct UserRow {
    id: i64,
    name: String,
    email: String,
    status: String,
    company: String,
    role: String,
    department: String,
    country: String,
    city: String,
    visit_count: i64,
    spend_cents: i64,
    is_admin: i64,
    verified_on: Option<String>,
    bio: String,
    avatar_bg: String,
    created_at: String,
}

fn user_json(u: &UserRow) -> Value {
    json!({
        "id": u.id,
        "name": u.name,
        "email": u.email,
        "status": u.status,
        "company": u.company,
        "role": u.role,
        "department": u.department,
        "country": u.country,
        "city": u.city,
        "visit_count": u.visit_count,
        "spend_cents": u.spend_cents,
        "is_admin": u.is_admin != 0,
        "verified_on": u.verified_on,
        "bio": u.bio,
        "avatar_bg": u.avatar_bg,
        "created_at": u.created_at,
    })
}

const USER_SELECT: &str = "id, name, email, status, company, role, department, country, city, visit_count, spend_cents, is_admin, verified_on, bio, avatar_bg, created_at";

fn status_options() -> Vec<SelectOption> {
    vec![
        SelectOption { value: "active".into(), label: "Active".into(), disabled: None },
        SelectOption { value: "pending".into(), label: "Pending".into(), disabled: None },
        SelectOption { value: "inactive".into(), label: "Inactive".into(), disabled: None },
        SelectOption { value: "blocked".into(), label: "Blocked".into(), disabled: None },
        SelectOption { value: "deleted".into(), label: "Deleted".into(), disabled: None },
    ]
}

fn role_options() -> Vec<SelectOption> {
    vec![
        SelectOption { value: "admin".into(), label: "Admin".into(), disabled: None },
        SelectOption { value: "editor".into(), label: "Editor".into(), disabled: None },
        SelectOption { value: "viewer".into(), label: "Viewer".into(), disabled: None },
        SelectOption { value: "billing".into(), label: "Billing".into(), disabled: None },
    ]
}

fn status_badge_col() -> ColumnBuilder {
    let mut col = ColumnBuilder::badge("status", "Status")
        .sortable()
        .searchable()
        .sort_using_priority(&["active", "pending", "inactive", "blocked", "deleted"]);
    let mut map = BTreeMap::new();
    map.insert("active".into(), BadgeStyle { variant: Variant::Success, label: Some("Active".into()), icon: Some("check-circle".into()) });
    map.insert("pending".into(), BadgeStyle { variant: Variant::Info, label: Some("Pending".into()), icon: Some("clock".into()) });
    map.insert("inactive".into(), BadgeStyle { variant: Variant::Secondary, label: Some("Inactive".into()), icon: Some("pause-circle".into()) });
    map.insert("blocked".into(), BadgeStyle { variant: Variant::Danger, label: Some("Blocked".into()), icon: Some("ban".into()) });
    map.insert("deleted".into(), BadgeStyle { variant: Variant::Warning, label: Some("Deleted".into()), icon: Some("trash".into()) });
    col.col.badge_variants = Some(map);
    col
}

fn wide_sticky_actions() -> Vec<TableAction> {
    vec![
        TableAction {
            key: "toggle_admin".into(),
            label: "Make admin".into(),
            action_type: "action".into(),
            as_row_action: true,
            as_bulk_action: false,
            variant: Variant::Secondary,
            as_button: true,
            icon: None,
            tooltip: Some("Toggle administrator privileges".into()),
            confirm: None,
            fields: vec![],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableAction {
            key: "activate".into(),
            label: "Activate".into(),
            action_type: "action".into(),
            as_row_action: false,
            as_bulk_action: true,
            variant: Variant::Success,
            as_button: false,
            icon: Some("check".into()),
            tooltip: Some("Mark selected users active".into()),
            confirm: None,
            fields: vec![],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableAction {
            key: "verify".into(),
            label: "Mark Verified".into(),
            action_type: "action".into(),
            as_row_action: false,
            as_bulk_action: true,
            variant: Variant::Secondary,
            as_button: false,
            icon: Some("check".into()),
            tooltip: None,
            confirm: None,
            fields: vec![],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
    ]
}

fn demo_user_actions() -> Vec<TableAction> {
    vec![
        TableAction {
            key: "preview".into(),
            label: "Preview".into(),
            action_type: "link".into(),
            as_row_action: true,
            as_bulk_action: false,
            variant: Variant::Secondary,
            as_button: false,
            icon: None,
            tooltip: Some("Open user preview modal".into()),
            confirm: None,
            fields: vec![],
            method: "get".into(),
            prefetch: false,
            download: false,
            modal: json!(true),
            refresh: false,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableAction {
            key: "activate".into(),
            label: "Activate".into(),
            action_type: "action".into(),
            as_row_action: true,
            as_bulk_action: true,
            variant: Variant::Success,
            as_button: false,
            icon: Some("check".into()),
            tooltip: Some("Mark user(s) active".into()),
            confirm: None,
            fields: vec![],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableAction {
            key: "reassign_role".into(),
            label: "Reassign Role".into(),
            action_type: "action".into(),
            as_row_action: true,
            as_bulk_action: true,
            variant: Variant::Primary,
            as_button: false,
            icon: Some("pencil".into()),
            tooltip: Some("Change role with Action Form".into()),
            confirm: Some(ActionConfirm {
                title: "Reassign Role".into(),
                message: "Select the new role to assign to the selected user(s).".into(),
                confirm_button: Some("Apply Role".into()),
                cancel_button: Some("Cancel".into()),
            }),
            fields: vec![ActionField {
                name: "role".into(),
                label: "New Role".into(),
                field_type: "select".into(),
                required: true,
                placeholder: Some("Choose role...".into()),
                options: Some(role_options()),
                default_value: Some(json!("editor")),
            }],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableAction {
            key: "deactivate".into(),
            label: "Deactivate".into(),
            action_type: "action".into(),
            as_row_action: true,
            as_bulk_action: true,
            variant: Variant::Danger,
            as_button: false,
            icon: Some("trash".into()),
            tooltip: Some("Block account with optional audit reason".into()),
            confirm: Some(ActionConfirm {
                title: "Deactivate Account".into(),
                message: "This will set the selected account(s) to Blocked.".into(),
                confirm_button: Some("Deactivate".into()),
                cancel_button: Some("Cancel".into()),
            }),
            fields: vec![
                ActionField {
                    name: "reason".into(),
                    label: "Reason".into(),
                    field_type: "textarea".into(),
                    required: false,
                    placeholder: Some("Optional note saved to bio...".into()),
                    options: None,
                    default_value: None,
                },
                ActionField {
                    name: "notify".into(),
                    label: "Send notification email".into(),
                    field_type: "checkbox".into(),
                    required: false,
                    placeholder: None,
                    options: None,
                    default_value: Some(json!(true)),
                },
            ],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
    ]
}

fn demo_user_exports() -> Vec<TableExport> {
    vec![
        TableExport {
            key: "csv".into(),
            label: "CSV Export (formula-safe)".into(),
            format: "csv".into(),
            filename: "users.csv".into(),
            queued: false,
            selected_only: false,
            icon: Some("download".into()),
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
        TableExport {
            key: "json".into(),
            label: "JSON Export".into(),
            format: "json".into(),
            filename: "users.json".into(),
            queued: false,
            selected_only: false,
            icon: Some("download".into()),
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        },
    ]
}

fn standard_user_filters() -> Vec<FilterBuilder> {
    let mut date_filter = FilterBuilder::date("verified_on", "Verified On")
        .nullable()
        .search_key("verified");
    date_filter.filter.presets = vec![
        DatePreset {
            key: "2025-h2".into(),
            label: "H2 2025".into(),
            clause: clause::BETWEEN.into(),
            value: json!(["2025-07-01", "2025-12-31"]),
        },
        DatePreset {
            key: "unverified".into(),
            label: "Unverified".into(),
            clause: clause::IS_NOT_SET.into(),
            value: Value::Null,
        },
    ];

    vec![
        FilterBuilder::text("name", "Name").search_key("name"),
        FilterBuilder::set("status", "Status", status_options()).search_key("status"),
        FilterBuilder::set("role", "Role", role_options()).search_key("role"),
        FilterBuilder::set("company", "Company (lazy)", vec![])
            .lazy()
            .search_key("company"),
        FilterBuilder::set("department", "Department (lazy)", vec![])
            .lazy()
            .search_key("dept"),
        FilterBuilder::numeric("visit_count", "Visits").search_key("visits"),
        FilterBuilder::boolean("is_admin", "Admin").search_key("admin"),
        date_filter,
    ]
}

fn user_row_meta(row: &Value) -> TableRowMeta {
    let id = row["id"].as_i64().unwrap_or(0);
    let status = row["status"].as_str().unwrap_or("active");
    let is_admin = row["is_admin"].as_bool().unwrap_or(false);
    let visits = row["visit_count"].as_i64().unwrap_or(0);

    let mut action_overrides = BTreeMap::new();
    action_overrides.insert(
        "preview".into(),
        RowActionOverride {
            label: Some("Inspect".into()),
            disabled: None,
            hidden: None,
            url: Some(RowUrl {
                url: format!("#modal-user-{id}"),
                method: Some("get".into()),
                preserve_scroll: Some(true),
                preserve_state: Some(true),
                prefetch: None,
                download: None,
                external: None,
                modal: Some(json!({ "user": row })),
                data: None,
            }),
            confirm: None,
        },
    );
    if status == "active" {
        action_overrides.insert(
            "activate".into(),
            RowActionOverride {
                hidden: Some(true),
                ..RowActionOverride::default()
            },
        );
    }
    if status == "deleted" {
        action_overrides.insert(
            "deactivate".into(),
            RowActionOverride {
                disabled: Some(true),
                label: Some("Deleted".into()),
                ..RowActionOverride::default()
            },
        );
    }

    action_overrides.insert(
        "toggle_admin".into(),
        RowActionOverride {
            label: Some(if is_admin { "Revoke admin" } else { "Make admin" }.into()),
            ..RowActionOverride::default()
        },
    );

    let mut data_attributes = BTreeMap::new();
    data_attributes.insert("user-status".into(), status.to_owned());
    if is_admin || visits >= 2000 {
        data_attributes.insert("user-tier".into(), "vip".into());
    }

    TableRowMeta {
        selectable: Some(status != "deleted"),
        expandable: Some(true),
        actions: Some(action_overrides),
        data_attributes: Some(data_attributes),
        ..TableRowMeta::default()
    }
}

async fn attach_views(
    mut resource: TableResource<Value>,
    table_key: &str,
) -> laravel::Result<TableResource<Value>> {
    let items = load_saved_views(table_key).await?;
    resource.views = Some(TableViewsConfig {
        enabled: true,
        items,
        active_id: resource.state.view_id.clone(),
        allow_create: true,
        allow_delete: true,
        allow_default: true,
    });
    Ok(resource)
}

pub async fn overview(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("name")
        .sticky_header(false)
        .reorderable_columns(true)
        .resizable_columns(true)
        .search_syntax(true)
        .expandable(false)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::numeric("id", "ID")
                .sortable()
                .not_toggleable()
                .alignment(Alignment::Left),
            ColumnBuilder::text("name", "Name")
                .sortable()
                .searchable(),
            ColumnBuilder::text("email", "Email")
                .sortable()
                .searchable()
                .truncate(),
            status_badge_col(),
            ColumnBuilder::text("company", "Company")
                .sortable()
                .searchable()
                .truncate()
                .max_width(145),
            ColumnBuilder::numeric("visit_count", "Login Count")
                .sortable()
                .alignment(Alignment::Left),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
            ColumnBuilder::date("verified_on", "Verified").sortable(),
            ColumnBuilder::action(),
        ])
        .filters(standard_user_filters())
        .actions(demo_user_actions())
        .exports(demo_user_exports());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/"), user_json, user_row_meta)
        .await?;

    Ok(inertia::render("Overview", props! { users }))
}

pub async fn wide_and_sticky(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("id")
        .sticky_header(true)
        .reorderable_columns(true)
        .resizable_columns(true)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::numeric("id", "ID").sortable().not_toggleable().sticky().min_width(70),
            ColumnBuilder::text("name", "Full Name").sortable().searchable().sticky().min_width(185),
            ColumnBuilder::text("email", "Email").sortable().searchable().stickable().min_width(220),
            status_badge_col().stickable().min_width(120),
            ColumnBuilder::text("company", "Company").sortable().searchable().stickable().min_width(190),
            ColumnBuilder::text("department", "Department").sortable().searchable().stickable().min_width(140),
            ColumnBuilder::text("role", "Role").sortable().stickable().min_width(110),
            ColumnBuilder::text("city", "City").sortable().searchable().stickable().min_width(130),
            ColumnBuilder::text("country", "Country").sortable().stickable().min_width(100),
            ColumnBuilder::numeric("visit_count", "Visits").sortable().stickable().min_width(110),
            ColumnBuilder::numeric("spend_cents", "Annual Spend").sortable().stickable().min_width(140),
            ColumnBuilder::date("verified_on", "Verified").sortable().stickable().min_width(130),
            ColumnBuilder::text("bio", "Bio").wrap().min_width(260),
            ColumnBuilder::action().sticky(),
        ])
        .filters(standard_user_filters())
        .actions(wide_sticky_actions());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/wide-and-sticky"), user_json, user_row_meta)
        .await?;

    Ok(inertia::render("WideAndSticky", props! { users }))
}

pub async fn multiple_tables(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");

    #[derive(db::FromRow)]
    struct CronRow {
        id: i64,
        command: String,
        frequency: String,
        user_name: String,
        status: String,
        last_duration_ms: i64,
        last_run_at: String,
    }
    #[derive(db::FromRow)]
    struct DaemonRow {
        id: i64,
        name: String,
        command: String,
        processes: i64,
        memory_mb: i64,
        status: String,
        uptime_hours: i64,
    }

    let crons_builder = TableBuilder::new("id")
        .as_name("crons")
        .prop_name("crons")
        .default_sort("id")
        .per_page_options(vec![5, 10, 20])
        .default_per_page(5)
        .columns(vec![
            ColumnBuilder::text("command", "Command").sortable().searchable(),
            ColumnBuilder::text("frequency", "Schedule").sortable(),
            ColumnBuilder::text("user_name", "User").sortable(),
            ColumnBuilder::badge("status", "Health")
                .sortable()
                .badge_variant("healthy", Variant::Success, Some("Healthy"))
                .badge_variant("warning", Variant::Warning, Some("Warning"))
                .badge_variant("failed", Variant::Danger, Some("Failed")),
            ColumnBuilder::numeric("last_duration_ms", "Duration (ms)")
                .sortable()
                .aggregate("avg", "filtered"),
            ColumnBuilder::datetime("last_run_at", "Last Run").sortable(),
        ])
        .filters(vec![FilterBuilder::set(
            "status",
            "Health",
            vec![
                SelectOption { value: "healthy".into(), label: "Healthy".into(), disabled: None },
                SelectOption { value: "warning".into(), label: "Warning".into(), disabled: None },
                SelectOption { value: "failed".into(), label: "Failed".into(), disabled: None },
            ],
        )]);

    let daemons_builder = TableBuilder::new("id")
        .as_name("daemons")
        .prop_name("daemons")
        .default_sort("-memory_mb")
        .per_page_options(vec![5, 10, 20])
        .default_per_page(5)
        .columns(vec![
            ColumnBuilder::text("name", "Daemon").sortable().searchable(),
            ColumnBuilder::text("command", "Command").searchable().truncate(),
            ColumnBuilder::numeric("processes", "Procs").sortable().aggregate("sum", "filtered"),
            ColumnBuilder::numeric("memory_mb", "Memory (MB)").sortable().aggregate("sum", "filtered"),
            ColumnBuilder::badge("status", "State")
                .sortable()
                .badge_variant("running", Variant::Success, Some("Running"))
                .badge_variant("restarting", Variant::Warning, Some("Restarting"))
                .badge_variant("stopped", Variant::Danger, Some("Stopped")),
            ColumnBuilder::numeric("uptime_hours", "Uptime (h)").sortable(),
        ])
        .filters(vec![FilterBuilder::set(
            "status",
            "State",
            vec![
                SelectOption { value: "running".into(), label: "Running".into(), disabled: None },
                SelectOption { value: "restarting".into(), label: "Restarting".into(), disabled: None },
                SelectOption { value: "stopped".into(), label: "Stopped".into(), disabled: None },
            ],
        )]);

    let crons = crons_builder
        .execute_sql::<CronRow, _, _>(
            &conn,
            "crons",
            "id, command, frequency, user_name, status, last_duration_ms, last_run_at",
            query_str,
            Some("/multiple-tables"),
            |r| json!({
                "id": r.id, "command": r.command, "frequency": r.frequency,
                "user_name": r.user_name, "status": r.status,
                "last_duration_ms": r.last_duration_ms, "last_run_at": r.last_run_at,
            }),
            |_| TableRowMeta::default(),
        )
        .await?;

    let daemons = daemons_builder
        .execute_sql::<DaemonRow, _, _>(
            &conn,
            "daemons",
            "id, name, command, processes, memory_mb, status, uptime_hours",
            query_str,
            Some("/multiple-tables"),
            |r| json!({
                "id": r.id, "name": r.name, "command": r.command,
                "processes": r.processes, "memory_mb": r.memory_mb,
                "status": r.status, "uptime_hours": r.uptime_hours,
            }),
            |_| TableRowMeta::default(),
        )
        .await?;

    // Empty table showcasing EmptyState with CTA action
    let mut empty_builder = TableBuilder::new("id")
        .as_name("empty")
        .prop_name("empty_table")
        .columns(vec![
            ColumnBuilder::text("name", "Webhook"),
            ColumnBuilder::text("url", "Endpoint"),
            ColumnBuilder::badge("status", "Status"),
        ]);
    empty_builder.empty_state = Some(TableEmptyState {
        title: "No webhooks configured yet".into(),
        message: Some("Create your first webhook endpoint to stream real-time table events.".into()),
        icon: json!("inbox"),
        actions: vec![EmptyStateAction {
            label: "Browse Overview".into(),
            url: "/".into(),
            variant: Some(Variant::Primary),
            icon: None,
            modal: None,
            class_name: None,
        }],
        data_attributes: BTreeMap::new(),
        meta: BTreeMap::new(),
    });
    let empty_table = empty_builder.build_from_rows(vec![], "", Some("/multiple-tables"), |_| TableRowMeta::default());

    Ok(inertia::render(
        "MultipleTables",
        props! { crons, daemons, empty_table },
    ))
}

pub async fn filtering(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("name")
        .sticky_header(true)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("role", "Role").sortable(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::text("department", "Department").sortable(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable().aggregate("avg", "filtered"),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
            ColumnBuilder::date("verified_on", "Verified").sortable(),
        ])
        .filters(standard_user_filters());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/filtering"), user_json, |_| TableRowMeta::default())
        .await?;

    Ok(inertia::render("Filtering", props! { users }))
}

pub async fn power_search(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let mut builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("-visit_count")
        .search_syntax(true)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            ColumnBuilder::text("email", "Email").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::text("role", "Role").sortable(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable().aggregate("sum", "filtered"),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
            ColumnBuilder::date("verified_on", "Verified").sortable(),
        ])
        .filters(standard_user_filters());
    builder.search_autofocus = true;

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/power-search"), user_json, |_| TableRowMeta::default())
        .await?;

    Ok(inertia::render("PowerSearch", props! { users }))
}

pub async fn orders(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let mode = url::form_urlencoded::parse(query_str.as_bytes())
        .find(|(k, _)| k == "mode")
        .map(|(_, v)| v.into_owned())
        .unwrap_or_else(|| "full".to_owned());

    #[derive(db::FromRow)]
    struct OrderRow {
        id: i64,
        order_number: String,
        customer_name: String,
        company: String,
        status: String,
        item_count: i64,
        subtotal_cents: i64,
        tax_cents: i64,
        total_cents: i64,
        ordered_on: String,
        notes: String,
    }

    let mut builder = TableBuilder::new("id")
        .prop_name("orders")
        .default_sort("-ordered_on")
        .per_page_options(vec![10, 20, 50])
        .default_per_page(10)
        .sticky_header(true)
        .expandable(true)
        .search_syntax(true)
        .endpoints(signed_endpoints("orders"))
        .columns(vec![
            ColumnBuilder::text("order_number", "Order #").sortable().searchable().not_toggleable().sticky(),
            ColumnBuilder::text("customer_name", "Customer").sortable().searchable(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::badge("status", "Status")
                .sortable()
                .badge_variant("paid", Variant::Success, Some("Paid"))
                .badge_variant("shipped", Variant::Info, Some("Shipped"))
                .badge_variant("processing", Variant::Primary, Some("Processing"))
                .badge_variant("pending", Variant::Warning, Some("Pending"))
                .badge_variant("cancelled", Variant::Danger, Some("Cancelled")),
            ColumnBuilder::numeric("item_count", "Tons")
                .sortable()
                .aggregate("avg", "page"),
            ColumnBuilder::numeric("total_cents", "Total")
                .sortable()
                .aggregate("sum", "filtered"),
            ColumnBuilder::date("ordered_on", "Ordered On").sortable(),
        ])
        .filters(vec![
            FilterBuilder::set(
                "status",
                "Status",
                vec![
                    SelectOption { value: "paid".into(), label: "Paid".into(), disabled: None },
                    SelectOption { value: "shipped".into(), label: "Shipped".into(), disabled: None },
                    SelectOption { value: "processing".into(), label: "Processing".into(), disabled: None },
                    SelectOption { value: "pending".into(), label: "Pending".into(), disabled: None },
                    SelectOption { value: "cancelled".into(), label: "Cancelled".into(), disabled: None },
                ],
            )
            .search_key("status"),
            FilterBuilder::numeric("total_cents", "Total (cents)").search_key("total"),
            FilterBuilder::date("ordered_on", "Ordered On").search_key("date"),
        ])
        .actions(vec![TableAction {
            key: "mark_shipped".into(),
            label: "Mark Shipped".into(),
            action_type: "action".into(),
            as_row_action: false,
            as_bulk_action: true,
            variant: Variant::Primary,
            as_button: false,
            icon: Some("check".into()),
            tooltip: None,
            confirm: Some(ActionConfirm {
                title: "Mark Orders Shipped".into(),
                message: "Update status to Shipped for the selected orders?".into(),
                confirm_button: Some("Mark Shipped".into()),
                cancel_button: Some("Cancel".into()),
            }),
            fields: vec![],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        }])
        .exports(vec![
            TableExport {
                key: "csv".into(),
                label: "Export Orders CSV".into(),
                format: "csv".into(),
                filename: "orders.csv".into(),
                queued: false,
                selected_only: false,
                icon: Some("download".into()),
                data_attributes: BTreeMap::new(),
                meta: BTreeMap::new(),
            },
            TableExport {
                key: "json".into(),
                label: "Export Orders JSON".into(),
                format: "json".into(),
                filename: "orders.json".into(),
                queued: false,
                selected_only: false,
                icon: Some("download".into()),
                data_attributes: BTreeMap::new(),
                meta: BTreeMap::new(),
            },
        ]);

    match mode.as_str() {
        "simple" => builder.pagination_type = PaginationType::Simple,
        "infinite-auto" => builder.infinite_scroll = json!({ "mode": "auto" }),
        "infinite-button" => builder.infinite_scroll = json!({ "mode": "button", "label": "Load more orders" }),
        _ => builder.pagination_type = PaginationType::Full,
    }

    let orders = builder
        .execute_sql::<OrderRow, _, _>(
            &conn,
            "orders",
            "id, order_number, customer_name, company, status, item_count, subtotal_cents, tax_cents, total_cents, ordered_on, notes",
            query_str,
            Some("/orders"),
            |r| json!({
                "id": r.id,
                "order_number": r.order_number,
                "customer_name": r.customer_name,
                "company": r.company,
                "status": r.status,
                "item_count": r.item_count,
                "subtotal_cents": r.subtotal_cents,
                "tax_cents": r.tax_cents,
                "total_cents": r.total_cents,
                "ordered_on": r.ordered_on,
                "notes": r.notes,
            }),
            |row| TableRowMeta {
                expandable: Some(row["status"].as_str() != Some("cancelled")),
                ..TableRowMeta::default()
            },
        )
        .await?;

    Ok(inertia::render("Orders", props! { orders, mode }))
}

pub async fn actions(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("id")
        .per_page_options(vec![10, 25, 50])
        .default_per_page(10)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::numeric("id", "ID").sortable().not_toggleable(),
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("role", "Role").sortable(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable(),
            ColumnBuilder::text("bio", "Bio / Audit Note").truncate(),
            ColumnBuilder::action(),
        ])
        .filters(standard_user_filters())
        .actions(demo_user_actions());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/actions"), user_json, user_row_meta)
        .await?;

    Ok(inertia::render("Actions", props! { users }))
}

pub async fn inline_editing(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("id")
        .per_page_options(vec![15, 30])
        .default_per_page(15)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::numeric("id", "ID").sortable().not_toggleable(),
            ColumnBuilder::text("name", "Name (text)")
                .sortable()
                .searchable()
                .editable("text", true),
            status_badge_col().editable_dropdown(status_options(), true),
            ColumnBuilder::text("role", "Role (dropdown)")
                .sortable()
                .editable_dropdown(role_options(), true),
            ColumnBuilder::numeric("visit_count", "Visits (number)")
                .sortable()
                .editable("number", true),
            ColumnBuilder::boolean("is_admin", "Admin (toggle)")
                .sortable()
                .editable("toggle", false),
            ColumnBuilder::date("verified_on", "Verified (date)")
                .sortable()
                .editable("date", false),
            ColumnBuilder::text("bio", "Bio (textarea)")
                .truncate()
                .editable("textarea", false),
        ])
        .filters(standard_user_filters());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/inline-editing"), user_json, |_| TableRowMeta::default())
        .await?;

    Ok(inertia::render("InlineEditing", props! { users }))
}

pub async fn saved_views(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("name")
        .search_syntax(true)
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::numeric("id", "ID").sortable().not_toggleable(),
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            ColumnBuilder::text("email", "Email").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable(),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
            ColumnBuilder::date("verified_on", "Verified").sortable(),
        ])
        .filters(standard_user_filters());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/saved-views"), user_json, |_| TableRowMeta::default())
        .await?;
    let users = attach_views(users, "users").await?;

    Ok(inertia::render("SavedViews", props! { users }))
}

pub async fn translations(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("name")
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            ColumnBuilder::text("email", "Email").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable(),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
        ])
        .filters(standard_user_filters())
        .actions(demo_user_actions());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/translations"), user_json, user_row_meta)
        .await?;

    Ok(inertia::render("Translations", props! { users }))
}

pub async fn theming(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("name")
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Name").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::numeric("visit_count", "Visits").sortable().aggregate("sum", "filtered"),
            ColumnBuilder::boolean("is_admin", "Admin").sortable(),
        ])
        .filters(standard_user_filters())
        .actions(demo_user_actions());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/theming"), user_json, user_row_meta)
        .await?;

    Ok(inertia::render("Theming", props! { users }))
}

pub async fn slots(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("-visit_count")
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Member").sortable().searchable(),
            status_badge_col(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::numeric("visit_count", "Engagement").sortable(),
            ColumnBuilder::numeric("spend_cents", "Annual Spend").sortable().aggregate("sum", "filtered"),
        ])
        .filters(standard_user_filters());

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/slots"), user_json, |_| TableRowMeta::default())
        .await?;

    Ok(inertia::render("Slots", props! { users }))
}

pub async fn renderers(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");
    let mut range_filter = FilterBuilder::numeric("visit_count", "Visit Range");
    range_filter.filter.filter_type = "visit-range".into();
    range_filter.filter.clauses = vec![clause::BETWEEN.into()];
    range_filter.filter.default_clause = clause::BETWEEN.into();

    let builder = TableBuilder::new("id")
        .prop_name("users")
        .default_sort("-visit_count")
        .endpoints(signed_endpoints("users"))
        .columns(vec![
            ColumnBuilder::text("name", "Member").sortable().searchable(),
            ColumnBuilder::custom("status", "Health Dot", "status-dot").sortable(),
            ColumnBuilder::text("company", "Company").sortable().searchable(),
            ColumnBuilder::custom("visit_count", "Activity Meter", "progress-meter").sortable(),
            ColumnBuilder::custom("spend_cents", "Annual Value", "currency-cents").sortable(),
        ])
        .filters(vec![
            FilterBuilder::set("status", "Status", status_options()),
            range_filter,
        ]);

    let users = builder
        .execute_sql::<UserRow, _, _>(&conn, "users", USER_SELECT, query_str, Some("/renderers"), user_json, |_| TableRowMeta::default())
        .await?;

    Ok(inertia::render("Renderers", props! { users }))
}

pub async fn catalog(request: Request) -> laravel::Result<Page> {
    let conn = db::connection("demo")?;
    let query_str = request.uri().query().unwrap_or("");

    #[derive(db::FromRow)]
    struct ProductRow {
        id: i64,
        sku: String,
        name: String,
        category: String,
        price_cents: i64,
        stock: i64,
        rating: f64,
        status: String,
        summary: String,
        color_hex: String,
    }

    let builder = TableBuilder::new("id")
        .prop_name("products")
        .default_sort("name")
        .per_page_options(vec![9, 18, 36])
        .default_per_page(9)
        .endpoints(signed_endpoints("products"))
        .columns(vec![
            ColumnBuilder::text("name", "Product").sortable().searchable(),
            ColumnBuilder::text("sku", "SKU").sortable().searchable(),
            ColumnBuilder::text("category", "Category").sortable().searchable(),
            ColumnBuilder::numeric("price_cents", "Price").sortable(),
            ColumnBuilder::numeric("stock", "Stock").sortable(),
            ColumnBuilder::numeric("rating", "Rating").sortable(),
            ColumnBuilder::badge("status", "Availability").sortable(),
        ])
        .filters(vec![
            FilterBuilder::set(
                "category",
                "Category",
                vec![
                    SelectOption { value: "LiDAR Sensors".into(), label: "LiDAR Sensors".into(), disabled: None },
                    SelectOption { value: "Scale Gateways".into(), label: "Scale Gateways".into(), disabled: None },
                    SelectOption { value: "Rail Hardware".into(), label: "Rail Hardware".into(), disabled: None },
                    SelectOption { value: "Edge Compute".into(), label: "Edge Compute".into(), disabled: None },
                    SelectOption { value: "Safety Gear".into(), label: "Safety Gear".into(), disabled: None },
                    SelectOption { value: "Analytics".into(), label: "Analytics".into(), disabled: None },
                ],
            ),
            FilterBuilder::set(
                "status",
                "Status",
                vec![
                    SelectOption { value: "in_stock".into(), label: "In Stock".into(), disabled: None },
                    SelectOption { value: "low_stock".into(), label: "Low Stock".into(), disabled: None },
                    SelectOption { value: "preorder".into(), label: "Pre-order".into(), disabled: None },
                ],
            ),
        ])
        .actions(vec![TableAction {
            key: "restock".into(),
            label: "Restock Selected".into(),
            action_type: "action".into(),
            as_row_action: false,
            as_bulk_action: true,
            variant: Variant::Primary,
            as_button: true,
            icon: None,
            tooltip: None,
            confirm: Some(ActionConfirm {
                title: "Restock Inventory".into(),
                message: "Add stock units to the selected catalog products.".into(),
                confirm_button: Some("Add Stock".into()),
                cancel_button: Some("Cancel".into()),
            }),
            fields: vec![ActionField {
                name: "quantity".into(),
                label: "Units to add".into(),
                field_type: "number".into(),
                required: true,
                placeholder: Some("25".into()),
                options: None,
                default_value: Some(json!(25)),
            }],
            method: "post".into(),
            prefetch: false,
            download: false,
            modal: json!(false),
            refresh: true,
            data_attributes: BTreeMap::new(),
            meta: BTreeMap::new(),
        }]);

    let products = builder
        .execute_sql::<ProductRow, _, _>(
            &conn,
            "products",
            "id, sku, name, category, price_cents, stock, rating, status, summary, color_hex",
            query_str,
            Some("/catalog"),
            |r| json!({
                "id": r.id, "sku": r.sku, "name": r.name, "category": r.category,
                "price_cents": r.price_cents, "stock": r.stock, "rating": r.rating,
                "status": r.status, "summary": r.summary, "color_hex": r.color_hex,
            }),
            |_| TableRowMeta::default(),
        )
        .await?;

    Ok(inertia::render("Catalog", props! { products }))
}
