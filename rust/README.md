# laravel-table

Open-source, full-featured server-driven data table backend for **Laravel in Rust** (`laravel-rust` 0.3 + Inertia.js). Pairs with [`inertia-table-react`](https://www.npmjs.com/package/inertia-table-react) and [`inertia-table-ui-sdk`](https://www.npmjs.com/package/inertia-table-ui-sdk).

## Features

- Fluent `TableBuilder`, `ColumnBuilder`, `FilterBuilder`, and `ActionBuilder` API
- SQLite / PostgreSQL query execution with parameterized bindings
- Multi-column sorting, priority sorting, power search syntax (`status:active visits:>100`)
- Text, numeric, boolean, date (with presets), and set (including lazy-loaded) filters
- Footer aggregates (`count`, `sum`, `avg`, `min`, `max`) over filtered rows
- Row actions, bulk actions (with cross-page "select all + exclusions"), confirmation & form modals
- Inline editing, expandable rows, saved views, sticky columns & sticky headers
- CSV export with automatic spreadsheet formula-injection protection
- HMAC-SHA256 signed endpoints (`Signer`) scoped to user and table

## Quick Start

```toml
[dependencies]
laravel-table = "0.1"
```

```rust
use laravel_table::prelude::*;

let users = TableBuilder::new("id")
    .prop_name("users")
    .default_sort("name")
    .columns(vec![
        ColumnBuilder::numeric("id", "ID").sortable().not_toggleable(),
        ColumnBuilder::text("name", "Name").sortable().searchable(),
        ColumnBuilder::text("email", "Email").sortable().searchable(),
    ])
    .execute_sql::<UserRow, _, _>(&conn, "users", "SELECT id, name, email FROM users", query_str, Some("/users"), row_json, row_meta)
    .await?;
```

## License

MIT — see [LICENSE](LICENSE).
