# Inertia Table URL State Specification (v1)

Every table stores its query state in URL search parameters so filtered, sorted,
and paginated views are shareable, bookmarkable, and browser-history aware.

## Namespacing

- Default table (`name == "default"`): parameters live at the top level.
- Named table (`name != "default"`, e.g. `"daemons"`): every parameter is nested
  under `<name>[...]`.

| State field | Default table | Named table (`daemons`) |
|---|---|---|
| Search | `search=alice` | `daemons[search]=alice` |
| Sort (single/multi) | `sort=status,-created_at` | `daemons[sort]=status,-created_at` |
| Filter clause | `filters[status][clause]=in` | `daemons[filters][status][clause]=in` |
| Filter value (scalar) | `filters[name][value]=Ada` | `daemons[filters][name][value]=Ada` |
| Filter value (array/range) | `filters[status][value][]=active&filters[status][value][]=pending` | `daemons[filters][status][value][]=active` |
| Visible/ordered columns | `columns=id,name,email` | `daemons[columns]=id,name,email` |
| Per page | `perPage=30` | `daemons[perPage]=30` |
| Page (full/simple) | `page=2` | `daemons[page]=2` |
| Cursor (cursor pagination) | `cursor=eyJpZCI6MTB9` | `daemons[cursor]=eyJpZCI6MTB9` |
| Active saved view | `view=42` | `daemons[view]=42` |

## Normalization rules

1. Default values are omitted when serializing URLs (e.g. `page=1`, empty `search`,
   default `perPage`, default `sort`, default `columns`).
2. Multi-column sort encodes descending columns with a leading `-` (`-created_at`).
   When `multiSort` is `false`, only the first sort entry is honored.
3. Changing `search`, `filters`, `sort`, or `perPage` resets `page` to `1` and clears `cursor`.
4. Unrelated query parameters on the page URL are preserved across table navigations.
5. Multiple named tables on the same page preserve each other's query parameters.
