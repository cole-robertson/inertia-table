import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoUser } from "@/types"

const AVATAR_COLORS = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
]

function initials(name: string): string {
  const parts = name.replace(/[^a-zA-Z ]/g, "").trim().split(/\s+/)
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "?"
}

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
      <Table
        resource={users}
        cell={{
          name: ({ item }) => (
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ${AVATAR_COLORS[item.id % AVATAR_COLORS.length]}`}
              >
                {initials(item.name)}
              </span>
              <span className="font-medium text-neutral-900 dark:text-neutral-100">
                {item.name}
              </span>
            </div>
          ),
          spend_cents: ({ item }) => (
            <span className="font-mono text-xs">{formatUsd(item.spend_cents)}</span>
          ),
        }}
      />
    </DemoLayout>
  )
}
