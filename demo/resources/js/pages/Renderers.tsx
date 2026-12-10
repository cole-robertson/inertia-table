import {
  Table,
  registerColumnRenderer,
  registerFilterRenderer,
  type TableResource,
} from "inertia-table-react"
import { useState } from "react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoUser } from "@/types"

// Register reusable renderers once for custom serialized column/filter types
registerColumnRenderer<DemoUser>("status-dot", ({ value }) => {
  const s = String(value ?? "")
  const dotColor =
    s === "active"
      ? "bg-emerald-500"
      : s === "pending"
        ? "bg-amber-500"
        : s === "blocked" || s === "deleted"
          ? "bg-red-500"
          : "bg-zinc-400"
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium capitalize">
      <span className={`size-2 rounded-full ${dotColor}`} />
      {s}
    </span>
  )
})

registerColumnRenderer<DemoUser>("progress-meter", ({ value }) => {
  const num = Number(value ?? 0)
  const pct = Math.min(100, Math.round((num / 2500) * 100))
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-mono text-xs">{num.toLocaleString()}</span>
    </div>
  )
})

registerColumnRenderer<DemoUser>("currency-cents", ({ value }) => (
  <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
    {formatUsd(Number(value ?? 0))}
  </span>
))

registerFilterRenderer("visit-range", ({ activeFilter, onChange, onRemove }) => {
  const initial = Array.isArray(activeFilter?.value)
    ? activeFilter.value
    : ["500", "2000"]
  const [min, setMin] = useState(String(initial[0] ?? "500"))
  const [max, setMax] = useState(String(initial[1] ?? "2000"))

  return (
    <div className="space-y-2.5 text-xs">
      <div className="font-semibold">Custom Visit Range Renderer</div>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-zinc-500">Min visits</span>
          <input
            type="number"
            className="it-input w-full"
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="text-zinc-500">Max visits</span>
          <input
            type="number"
            className="it-input w-full"
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
        </label>
      </div>
      <div className="flex justify-between gap-2">
        <button type="button" className="it-btn it-btn-ghost it-btn-sm" onClick={onRemove}>
          Clear
        </button>
        <button
          type="button"
          className="it-btn it-btn-primary it-btn-sm"
          onClick={() => onChange("between", [min, max])}
        >
          Apply range
        </button>
      </div>
    </div>
  )
})

export default function Renderers({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Reusable Custom Renderers"
      description="Register column and filter components once at app startup by serialized type name (status-dot, progress-meter, currency-cents, visit-range) and reuse them automatically across every table."
      badges={["registerColumnRenderer", "registerFilterRenderer"]}
      code={{
        rust: `ColumnBuilder::custom("status", "Health Dot", "status-dot").sortable(),
ColumnBuilder::custom("visit_count", "Activity Meter", "progress-meter").sortable(),
ColumnBuilder::custom("spend_cents", "Annual Value", "currency-cents").sortable()`,
        react: `registerColumnRenderer("progress-meter", ({ value }) => <ActivityBar value={value} />)
registerFilterRenderer("visit-range", ({ onChange }) => <RangeEditor onChange={onChange} />)

// Zero per-page cell/filter overrides needed:
<Table resource={users} />`,
      }}
    >
      <Table resource={users} />
    </DemoLayout>
  )
}
