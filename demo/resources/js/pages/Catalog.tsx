import {
  ActionModal,
  TableProvider,
  useTableInstance,
  type TableResource,
} from "inertia-table-react"
import { Check, Package, Search, Star } from "lucide-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import { formatUsd, type DemoProduct } from "@/types"

const CATEGORIES = [
  "All",
  "LiDAR Sensors",
  "Scale Gateways",
  "Rail Hardware",
  "Edge Compute",
  "Safety Gear",
  "Analytics",
]

export default function Catalog({ products }: { products: TableResource<DemoProduct> }) {
  // 100% Headless UI driven by the exact same laravel-table backend!
  const inst = useTableInstance(products)
  const { table, selection, actions } = inst

  const activeCategory = table.activeFilters.find((f) => f.attribute === "category")
  const selectedCat = Array.isArray(activeCategory?.value)
    ? String(activeCategory.value[0] ?? "All")
    : "All"

  const restockAction = actions.bulkActions[0]

  return (
    <DemoLayout
      title="Headless Product Catalog"
      description="Built 100% with useTableInstance from inertia-table-react/headless — a responsive e-commerce card grid with search, category tabs, sort selector, multi-select cards, Action Form restocking, and pagination, all driven by the exact same laravel-table backend."
      badges={["inertia-table-react/headless", "Card Grid UI", "Bulk Restock Form"]}
      code={{
        react: `import { useTableInstance, type TableResource } from "inertia-table-react/headless"

export default function Catalog({ products }: { products: TableResource<Product> }) {
  const { table, selection, actions } = useTableInstance(products)
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {table.rows.map((p) => (
        <ProductCard key={p.id} product={p} selected={selection.isRowSelected(String(p.id))} />
      ))}
    </div>
  )
}`,
      }}
    >
      <TableProvider instance={inst}>
        {/* Custom Headless Controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[16rem] flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                className="it-input w-full pl-9"
                placeholder="Search products, SKU, category..."
                value={table.search}
                onChange={(e) => table.setSearch(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                className="it-input"
                aria-label="Sort products"
                value={
                  table.sort[0]
                    ? `${table.sort[0].direction === "desc" ? "-" : ""}${table.sort[0].attribute}`
                    : "name"
                }
                onChange={(e) => {
                  const val = e.target.value
                  const attr = val.replace(/^-/, "")
                  table.toggleSort(attr, false)
                }}
              >
                <option value="name">Sort: Name</option>
                <option value="price_cents">Sort: Price</option>
                <option value="stock">Sort: Stock</option>
                <option value="rating">Sort: Rating</option>
              </select>

              {restockAction && selection.selectedCount > 0 && (
                <button
                  type="button"
                  className="it-btn it-btn-primary"
                  onClick={() => void actions.runAction(restockAction)}
                >
                  Restock {selection.selectedCount} Selected
                </button>
              )}
            </div>
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const isActive = selectedCat === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    if (cat === "All") {
                      table.removeFilter("category")
                    } else {
                      table.setFilter("category", "in", [cat])
                    }
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>

          {/* Card Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {table.rows.map((p) => {
              const key = String(p.id)
              const selected = selection.isRowSelected(key)
              return (
                <div
                  key={key}
                  onClick={() => selection.toggleRow(key)}
                  className={`group cursor-pointer overflow-hidden rounded-xl border bg-white transition dark:bg-zinc-900 ${
                    selected
                      ? "border-blue-500 ring-2 ring-blue-500/20"
                      : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
                  }`}
                >
                  <div
                    className="flex h-28 items-center justify-between px-5 text-white"
                    style={{
                      background: `linear-gradient(135deg, ${p.color_hex}, ${p.color_hex}cc)`,
                    }}
                  >
                    <div>
                      <div className="font-mono text-[11px] opacity-80">{p.sku}</div>
                      <div className="mt-0.5 text-sm font-semibold">{p.category}</div>
                    </div>
                    <div
                      className={`flex size-7 items-center justify-center rounded-full border transition ${
                        selected
                          ? "border-white bg-white text-blue-600"
                          : "border-white/40 bg-black/15 text-white"
                      }`}
                    >
                      {selected ? <Check className="size-4" /> : <Package className="size-4" />}
                    </div>
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold">{p.name}</h3>
                        <span className="font-mono text-sm font-bold">
                          {formatUsd(p.price_cents)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {p.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Star className="size-3.5 fill-current" />
                        {p.rating.toFixed(1)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          p.stock === 0
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        }`}
                      >
                        {p.stock === 0 ? "Pre-order" : `${p.stock} in stock`}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Headless Pagination Bar */}
          <div className="flex items-center justify-between border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
            <span>
              Showing {products.results.from ?? 0}–{products.results.to ?? 0} of{" "}
              {products.results.total ?? 0} products
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="it-btn it-btn-sm"
                disabled={table.page <= 1}
                onClick={() => table.goToPage(table.page - 1)}
              >
                Previous
              </button>
              <span>
                Page {table.page} of {products.results.lastPage ?? 1}
              </span>
              <button
                type="button"
                className="it-btn it-btn-sm"
                disabled={table.page >= (products.results.lastPage ?? 1)}
                onClick={() => table.goToPage(table.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <ActionModal />
      </TableProvider>
    </DemoLayout>
  )
}
