# inertia-table-ui-sdk

shadcn + `@ui-sdk/react` and `@ui-sdk/core/agent` (WebMCP) adapter for [`inertia-table-react`](https://www.npmjs.com/package/inertia-table-react).

## Install

```bash
pnpm add inertia-table-react inertia-table-ui-sdk @ui-sdk/core @ui-sdk/react
```

## Usage

```tsx
import { UiSdkTable, type TableResource } from "inertia-table-ui-sdk"

export default function AuditIndex({ audit_table }: { audit_table: TableResource<AuditRow> }) {
  return <UiSdkTable label="Audit Log" resource={audit_table} />
}
```

## Agent / WebMCP Bridge

`<UiSdkTable>` registers a `@ui-sdk/core` primitive (`component: "inertia-table"`) exposing typed inspection and control actions (`describe`, `readRows`, `search`, `setFilter`, `sort`, `selectRow`, `toggleExpand`, `goToPage`, `runAction`, `runExport`, `applyView`, `commitEdit`) that work with `createAgent({ allow })` guardrails and native `@ui-sdk/react` Top Layer popovers, selects, and roving-focus filter chips.

## License

MIT — see [LICENSE](LICENSE).
