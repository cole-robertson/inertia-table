use std::path::PathBuf;

use laravel_table::prelude::*;
use laravel_table::search_syntax::parse_search_syntax;
use laravel_table::sql::{compile_order_by, compile_where};
use serde_json::{Value, json};

fn fixtures_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../protocol/fixtures")
}

#[test]
fn protocol_multi_table_query_conformance() {
    let raw = std::fs::read_to_string(fixtures_dir().join("multi-table-query.json"))
        .expect("read multi-table-query.json");
    let doc: Value = serde_json::from_str(&raw).expect("valid json");
    for case in doc["cases"].as_array().expect("cases array") {
        let name = case["name"].as_str().unwrap();
        let table_name = case["tableName"].as_str().unwrap();
        let query = case["query"].as_str().unwrap();
        let expected: ParsedQueryState =
            serde_json::from_value(case["expected"].clone()).expect("expected shape");
        let actual = parse_table_query(query, table_name);
        assert_eq!(actual, expected, "fixture case failed: {name}");
    }
}

#[test]
fn protocol_schema_required_keys_conformance() {
    let schema_raw = std::fs::read_to_string(
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../protocol/schema.json"),
    )
    .expect("read schema.json");
    let schema: Value = serde_json::from_str(&schema_raw).unwrap();
    let required = schema["required"].as_array().unwrap();

    let table = TableBuilder::new("id")
        .prop_name("users")
        .sticky_header(true)
        .reorderable_columns(true)
        .resizable_columns(true)
        .search_syntax(true)
        .columns(vec![
            ColumnBuilder::numeric("id", "ID")
                .sortable()
                .not_toggleable()
                .sticky()
                .aggregate("count", "filtered"),
            ColumnBuilder::text("name", "Full Name")
                .sortable()
                .searchable()
                .editable("text", true),
            ColumnBuilder::badge("status", "Status")
                .sortable()
                .badge_variant("active", Variant::Success, Some("Active")),
            ColumnBuilder::numeric("visits", "Visits")
                .sortable()
                .aggregate("sum", "filtered"),
        ])
        .filters(vec![
            FilterBuilder::set(
                "status",
                "Status",
                vec![
                    SelectOption { value: "active".into(), label: "Active".into(), disabled: None },
                    SelectOption { value: "blocked".into(), label: "Blocked".into(), disabled: None },
                ],
            )
            .search_key("status"),
            FilterBuilder::numeric("visits", "Visits").search_key("visits"),
        ]);

    let rows = vec![
        json!({ "id": 1, "name": "Ada Lovelace", "status": "active", "visits": 150 }),
        json!({ "id": 2, "name": "Grace Hopper", "status": "blocked", "visits": 80 }),
    ];

    let resource = table.build_from_rows(rows, "sort=-visits", Some("/users"), |_| {
        TableRowMeta::default()
    });
    let serialized = serde_json::to_value(&resource).expect("serialize resource");

    for req in required {
        let key = req.as_str().unwrap();
        assert!(
            serialized.get(key).is_some(),
            "missing required protocol key: {key}"
        );
    }
    assert_eq!(serialized["version"], 1);
    assert_eq!(resource.results.data[0]["name"], "Ada Lovelace");
    assert_eq!(resource.aggregates["visits"].formatted, "230");
}

#[test]
fn power_search_and_sql_compiler() {
    let cols = vec![
        ColumnBuilder::text("name", "Name").sortable().searchable(),
        ColumnBuilder::badge("status", "Status")
            .sortable()
            .sort_using_priority(&["active", "pending", "blocked"]),
        ColumnBuilder::numeric("visits", "Visits").sortable(),
    ];
    let filters = vec![
        FilterBuilder::set("status", "Status", vec![]).search_key("status"),
        FilterBuilder::numeric("visits", "Visits").search_key("visits"),
    ];
    let table = TableBuilder::new("id")
        .columns(cols)
        .filters(filters)
        .search_syntax(true);

    let compiled = compile_where(
        SqlDialect::Sqlite,
        "status:active,pending visits:>=100 ada",
        true,
        &[],
        &table.column_sql_specs(),
        &table.filter_sql_specs(),
        &[],
    );

    assert!(compiled.sql.contains("status IN (?, ?)"));
    assert!(compiled.sql.contains("visits >= ?"));
    assert!(compiled.sql.contains("LOWER(CAST(name AS TEXT)) LIKE ?"));
    assert_eq!(
        compiled.params,
        vec![
            SqlParam::Text("active".into()),
            SqlParam::Text("pending".into()),
            SqlParam::Int(100),
            SqlParam::Text("%ada%".into()),
        ]
    );

    let order = compile_order_by(
        &parse_sort_param("status,-visits"),
        &table.column_sql_specs(),
        true,
        "id ASC",
    );
    assert!(order.contains("CASE status WHEN 'active' THEN 0"));
    assert!(order.contains("visits DESC"));

    let parsed = parse_search_syntax("unknown:123 status:", &["status".into()]);
    assert_eq!(parsed.diagnostics.len(), 2);
}

#[test]
fn csv_export_protects_against_formula_injection() {
    let table = TableBuilder::new("id").columns(vec![
        ColumnBuilder::text("name", "Name"),
        ColumnBuilder::text("note", "Note"),
    ]);
    let rows = vec![json!({ "name": "=CMD('calc')", "note": "Normal" })];
    let safe_csv = table.export_csv(&rows, false);
    assert!(safe_csv.contains("'=CMD('calc')"));

    let raw_csv = table.export_csv(&rows, true);
    assert!(raw_csv.contains("\n=CMD('calc'),Normal"));
}

#[test]
fn signer_enforces_user_purpose_and_integrity() {
    let signer = Signer::new("secret-key", 60);
    let tok = signer.sign(json!({ "table": "orgs", "user_id": "42", "purpose": "edit" }));
    let verified = signer.verify(&tok, Some("42"), Some("edit")).unwrap();
    assert_eq!(verified["table"], "orgs");

    assert!(matches!(
        signer.verify(&tok, Some("99"), Some("edit")),
        Err(TokenError::UserMismatch)
    ));
    assert!(matches!(
        signer.verify(&format!("{tok}x"), Some("42"), Some("edit")),
        Err(TokenError::InvalidSignature)
    ));
}
