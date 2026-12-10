import { router } from "@inertiajs/react"
import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoOrder, type DemoOrderDetail } from "@/types"

const MODES = [
  { id: "full", label: "Full Pagination" },
  { id: "simple", label: "Simple Pagination" },
  { id: "infinite-button", label: "Infinite (Load More Button)" },
  { id: "infinite-auto", label: "Infinite (Auto Scroll)" },
]

export default function Orders({
  orders,
  mode,
}: {
  orders: TableResource<DemoOrder>
  mode: string
}) {
  return (
    <DemoLayout
      title="Orders, Expandable Rows, Aggregates & Exports"
      description="Lazy-loaded expandable order line items via signed /_table/expand (cancelled orders cannot expand), filtered SQL SUM + page-scope AVG footer aggregates, CSV/JSON exports, and switchable pagination & infinite scroll modes."
      badges={["Lazy Expandable Rows", "SQL + Page Aggregates", "CSV/JSON Export", "Infinite Scroll"]}
      code={{
        rust: `TableBuilder::new("id")
    .expandable(true)
    .columns(vec![
        ColumnBuilder::numeric("item_count", "Tons").aggregate("avg", "page"),
        ColumnBuilder::numeric("total_cents", "Total").aggregate("sum", "filtered"),
    ])`,
        react: `<Table
  resource={orders}
  expandedRow={({ data, loading, error, retry }) => ...}
/>`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-zinc-500">Pagination mode:</span>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => router.get("/orders", { mode: m.id })}
              className={`it-btn it-btn-sm ${mode === m.id ? "it-btn-primary" : ""}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-zinc-500">
          Expand any non-cancelled row to lazy-load its line items from SQLite.
        </span>
      </div>

      <Table
        resource={orders}
        cell={{
          total_cents: ({ item }) => (
            <span className="font-mono font-medium">{formatUsd(item.total_cents)}</span>
          ),
        }}
        expandedRow={({ data, loading, error, retry }) => {
          if (loading) {
            return <div className="text-xs text-zinc-500">Loading line items from SQLite...</div>
          }
          if (error) {
            return (
              <div className="flex items-center gap-2 text-xs text-red-600">
                <span>Could not load order details: {error}</span>
                <button type="button" className="it-btn it-btn-sm" onClick={retry}>
                  Retry
                </button>
              </div>
            )
          }
          const detail = data as DemoOrderDetail | null
          if (!detail) return null
          return (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold">
                  Line Items for {detail.order_number}
                </div>
                <div className="text-zinc-500">{detail.notes}</div>
              </div>
              <div className="overflow-x-auto rounded-md border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                    <tr>
                      <th className="px-3 py-1.5 font-medium">SKU</th>
                      <th className="px-3 py-1.5 font-medium">Commodity</th>
                      <th className="px-3 py-1.5 text-right font-medium">Tons</th>
                      <th className="px-3 py-1.5 text-right font-medium">Unit Price</th>
                      <th className="px-3 py-1.5 text-right font-medium">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((li, idx) => (
                      <tr key={idx} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                        <td className="px-3 py-1.5 font-mono">{li.sku}</td>
                        <td className="px-3 py-1.5">{li.commodity}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{li.tons}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{formatUsd(li.unit_price_cents)}</td>
                        <td className="px-3 py-1.5 text-right font-mono font-medium">{formatUsd(li.line_total_cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-4 font-mono text-zinc-600 dark:text-zinc-400">
                <span>Subtotal: {formatUsd(detail.subtotal_cents)}</span>
                <span>Tax (7%): {formatUsd(detail.tax_cents)}</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Total: {formatUsd(detail.total_cents)}
                </span>
              </div>
            </div>
          )
        }}
      />
    </DemoLayout>
  )
}
