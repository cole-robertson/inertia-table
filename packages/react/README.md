# inertia-table-react

Open-source, full-featured React 18/19 data table for Inertia.js. Speaks the shared Inertia Table v1 wire protocol used by [`inertia_table`](https://rubygems.org/gems/inertia_table) (Ruby on Rails) and [`laravel-table`](https://crates.io/crates/laravel-table) (Laravel in Rust).

## Install

```bash
pnpm add inertia-table-react
```

```tsx
import "inertia-table-react/theme.css"
// Optional: bridge directly onto shadcn/ui CSS tokens
import "inertia-table-react/shadcn.css"

import { Table, type TableResource } from "inertia-table-react"

export default function UsersIndex({ users }: { users: TableResource<User> }) {
  return <Table resource={users} />
}
```

## Headless Mode

```tsx
import { useTableInstance, TableProvider } from "inertia-table-react/headless"
```

Looking for shadcn + `@ui-sdk/react` components with built-in `@ui-sdk/core/agent` / WebMCP table controls? See [`inertia-table-ui-sdk`](https://www.npmjs.com/package/inertia-table-ui-sdk).

## License

MIT — see [LICENSE](LICENSE).
