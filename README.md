# Inertia Table

Open-source (MIT), full-featured server-driven data tables for **Inertia.js**, with first-class backends for **Rails (`inertia_table`)** and **Laravel for Rust (`laravel-table`)**, and a React 19 UI + headless package (**`inertia-table-react`**).

All three packages conform to one versioned wire protocol (`protocol/schema.json`) and URL state contract (`protocol/url-state.md`).

## Packages

| Package | Ecosystem | Path |
|---|---|---|
| `inertia-table-react` | npm (TypeScript / React 19 / Inertia v2-v3) | `packages/react/` |
| `inertia_table` | RubyGems (Rails 7.1+ / 8.x / `inertia_rails`) | `ruby/` |
| `laravel-table` | crates.io (`laravel-rust` 0.3+) | `rust/` |

## Features

- **Query builder**: global search, mapped-label search, Power Search syntax (`status:active,pending -status:deleted visits:>=100 is:admin`), 5 filter types (Text, Numeric, Set w/ lazy options, Date/DateTime w/ presets, Boolean) across 19 clauses, relationship dot-path sorting & filtering (`company.name`), multi-column sorting, and priority `CASE` sorting.
- **Layout & interaction**: sticky headers & left/right pinned columns, drag-to-reorder columns, drag-to-resize columns, column visibility toggle, expandable rows (eager or lazy-loaded), clickable rows & cells, Inertia Modal integration, footer aggregates (`sum`, `avg`, `min`, `max`, `count` in filtered or page scope), inline editing (10 editors with validation & authorization), row actions, bulk actions (with select-all across pages + exclusions + Action Forms), CSV/XLSX/PDF/JSON exports with formula-injection protection + queued export hooks, saved views (bookmarks), multiple named tables per page, full/simple/cursor pagination + infinite scroll, deferred `<TableSkeleton />`, and empty states.
- **Customization**: zero heavy UI-kit lock-in, semantic CSS variable theme (`theme.css`), drop-in shadcn/ui token bridge (`shadcn.css`), dark mode & RTL logical properties, render props/slots, reusable column & filter renderer registries, i18n translations, and a `/headless` entrypoint (`useTableInstance`, `TableProvider`).
- **Security**: expiring, user-scoped HMAC-SHA256 signed endpoint tokens for mutations, inline edits, row expansion, lazy filter options, exports, and saved views.

## License

MIT — Cole Robertson
