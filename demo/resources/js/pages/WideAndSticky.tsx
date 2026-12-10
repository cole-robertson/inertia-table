import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoUser } from "@/types"

export default function WideAndSticky({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Wide & Sticky"
      description="14 columns with sticky header, left-pinned ID & Full Name, right-pinned Actions, drag-to-reorder column headers, drag-to-resize column edges, and pin/unpin controls inside the Columns menu."
      badges={["Sticky Left & Right", "Drag Reorder", "Drag Resize"]}
      code={{
        rust: `TableBuilder::new("id")
    .sticky_header(true)
    .reorderable_columns(true)
    .resizable_columns(true)
    .columns(vec![
        ColumnBuilder::numeric("id", "ID").sticky().min_width(70),
        ColumnBuilder::text("name", "Full Name").sticky().min_width(185),
        ColumnBuilder::text("email", "Email").stickable().min_width(220),
        // ... 10 more wide columns ...
        ColumnBuilder::action().sticky(),
    ])`,
        react: `<Table resource={users} />`,
      }}
    >
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
        Try scrolling horizontally, dragging any column header to reorder, dragging the right border of a column header to resize, or pinning extra columns in the <strong>Columns</strong> dropdown.
      </div>
      <Table
        resource={users}
        cell={{
          spend_cents: ({ item }) => (
            <span className="font-mono text-xs">{formatUsd(item.spend_cents)}</span>
          ),
        }}
      />
    </DemoLayout>
  )
}
