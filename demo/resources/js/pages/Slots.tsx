import { Table, useTableInstance, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoUser } from "@/types"

export default function Slots({ users }: { users: TableResource<DemoUser> }) {
  // Share a single table instance between external controls and <Table instance={inst} />
  const inst = useTableInstance(users)

  const activeStatusFilter = inst.table.activeFilters.find(
    (f) => f.attribute === "status",
  )

  return (
    <DemoLayout
      title="Slots, Render Props & Shared Table State"
      description="Drive <Table instance={inst} /> from external quick-filter pills and summary cards while overriding cell, header, and topbar render props."
      badges={["Shared useTableInstance", "Cell & Header Slots", "Topbar Slots"]}
      code={{
        react: `const inst = useTableInstance(users)

// External controls share state directly with <Table />:
<button onClick={() => inst.table.setFilter("status", "in", ["active"])}>
  Only Active
</button>

<Table
  resource={users}
  instance={inst}
  afterActions={({ table }) => <span>{table.rows.length} visible</span>}
  cell={{
    visit_count: ({ item }) => <ProgressBar value={item.visit_count} />,
  }}
/>`,
      }}
    >
      {/* External controls sharing the exact table instance */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-zinc-500">External quick filters:</span>
          {(["all", "active", "pending", "blocked"] as const).map((status) => {
            const isSelected =
              status === "all"
                ? !activeStatusFilter
                : Array.isArray(activeStatusFilter?.value) &&
                  activeStatusFilter.value.includes(status)
            return (
              <button
                key={status}
                type="button"
                className={`it-btn it-btn-sm capitalize ${isSelected ? "it-btn-primary" : ""}`}
                onClick={() => {
                  if (status === "all") {
                    inst.table.removeFilter("status")
                  } else {
                    inst.table.setFilter("status", "in", [status])
                  }
                }}
              >
                {status}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-4 text-xs text-zinc-500">
          <span>
            Matching: <strong className="text-zinc-900 dark:text-zinc-100">{users.results.total}</strong>
          </span>
          <span>
            Filtered Spend:{" "}
            <strong className="font-mono text-zinc-900 dark:text-zinc-100">
              {formatUsd(Number(users.aggregates.spend_cents?.value ?? 0))}
            </strong>
          </span>
        </div>
      </div>

      <Table
        resource={users}
        instance={inst}
        afterActions={({ table }) => (
          <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Page {table.page} · {table.rows.length} rows
          </span>
        )}
        header={{
          visit_count: ({ column }) => (
            <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
              ★ {column.header}
            </span>
          ),
        }}
        cell={{
          visit_count: ({ item }) => {
            const pct = Math.min(100, Math.round((item.visit_count / 2500) * 100))
            return (
              <div className="flex items-center gap-2">
                <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-xs">{item.visit_count}</span>
              </div>
            )
          },
          spend_cents: ({ item }) => (
            <span className="font-mono text-xs font-semibold">
              {formatUsd(item.spend_cents)}
            </span>
          ),
        }}
      />
    </DemoLayout>
  )
}
