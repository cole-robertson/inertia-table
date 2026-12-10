import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

export default function Actions({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Row Actions, Bulk Actions & Action Forms"
      description="Live mutations via HMAC-signed /_table/action: Modal preview link, per-row dynamic hidden/disabled states, unselectable Deleted rows, VIP data-user-tier row highlighting, Select All across all 96 rows with exclusions, and multi-field Action Forms."
      badges={["Action Forms", "Select-All + Exclusions", "Row data-*", "Modal Link"]}
      code={{
        rails: `InertiaTable::Action.make("Deactivate", handle: ->(u, data) { u.deactivate!(data["reason"]) })
  .as_bulk_action
  .as_danger_button
  .field(name: :reason, label: "Reason", type: :textarea)
  .field(name: :notify, label: "Send email", type: :checkbox, default_value: true)
  .confirm(title: "Deactivate Account", message: "Block selected users?")`,
        react: `// Styled via row data-* attributes in CSS:
// tr[data-user-tier="vip"] td { background: rgba(234, 179, 8, 0.07); }
<Table resource={users} />`,
      }}
    >
      <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        Yellow-tinted rows carry <code className="font-mono">data-user-tier="vip"</code>. Deleted rows are unselectable and disable Deactivate. Select the header checkbox to reveal <strong>Select all 96 rows</strong> across pages, then uncheck one row to test exclusions!
      </div>
      <Table resource={users} className="actions-showcase" />
    </DemoLayout>
  )
}
