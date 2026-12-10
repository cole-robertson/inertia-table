import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

export default function InlineEditing({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Inline Editing"
      description="Click the edit pencil or double-click any cell to edit live against SQLite via HMAC-signed PATCH /_table/edit. Supports text, dropdown, number, instant toggle, date, and textarea editors with real 422 server validation."
      badges={["6 Live Editors", "Real SQLite PATCH", "422 Validation"]}
      code={{
        rust: `ColumnBuilder::text("name", "Name").editable("text", true),
ColumnBuilder::badge("status", "Status").editable_dropdown(status_options(), true),
ColumnBuilder::numeric("visit_count", "Visits").editable("number", true),
ColumnBuilder::boolean("is_admin", "Admin").editable("toggle", false),
ColumnBuilder::date("verified_on", "Verified").editable("date", false),
ColumnBuilder::text("bio", "Bio").editable("textarea", false)`,
        rails: `InertiaTable::Columns::TextColumn.make(:name).editable.rules(required: true)
InertiaTable::Columns::BadgeColumn.make(:status).editable_as_dropdown(status_options)
InertiaTable::Columns::NumericColumn.make(:visit_count).editable_as_number.rules(min: 0)
InertiaTable::Columns::BooleanColumn.make(:is_admin).editable_as_toggle`,
      }}
    >
      <div className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        Try entering a 1-letter name or negative visit count to see real server-side <code className="font-mono">422</code> validation errors inline! Use <strong>Reset demo database</strong> in the sidebar anytime.
      </div>
      <Table resource={users} />
    </DemoLayout>
  )
}
