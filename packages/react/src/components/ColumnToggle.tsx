import { useEffect, useRef, useState } from "react"
import { useTableContext } from "../headless/context"
import { ColumnsIcon, PinIcon, RotateCcwIcon } from "./Icons"

export function ColumnToggle() {
  const { resource, table, sticky } = useTableContext()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  const toggleableColumns = table.orderedColumns.filter(
    (c) => c.toggleable || c.stickable,
  )
  if (toggleableColumns.length === 0) return null

  const visibleAttrs = new Set(table.visibleColumns.map((c) => c.attribute))

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="it-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <ColumnsIcon size={14} />
        <span>{table.t("columns")}</span>
      </button>

      {open && (
        <div className="it-popover" style={{ minWidth: "15rem" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.25rem",
              maxHeight: "18rem",
              overflowY: "auto",
            }}
          >
            {toggleableColumns.map((col) => {
              const isVisible = visibleAttrs.has(col.attribute)
              const isSticky = sticky.stickyColumns.includes(col.attribute)
              return (
                <div
                  key={col.attribute}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    padding: "0.1875rem 0.25rem",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      fontSize: "0.8125rem",
                      cursor: col.toggleable ? "pointer" : "default",
                      flex: 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isVisible}
                      disabled={!col.toggleable}
                      onChange={() => table.toggleColumn(col.attribute)}
                    />
                    <span>{col.header || col.attribute}</span>
                  </label>
                  {col.stickable && isVisible && (
                    <button
                      type="button"
                      className={`it-btn it-btn-ghost it-btn-sm`}
                      style={{
                        padding: "0.1875rem",
                        color: isSticky
                          ? "var(--color-it-accent)"
                          : "var(--color-it-muted-foreground)",
                      }}
                      title={
                        isSticky
                          ? table.t("unpin_column")
                          : table.t("pin_column")
                      }
                      aria-label={
                        isSticky
                          ? `${table.t("unpin_column")} ${col.header}`
                          : `${table.t("pin_column")} ${col.header}`
                      }
                      onClick={() => sticky.toggleStickyColumn(col.attribute)}
                    >
                      <PinIcon size={13} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div
            style={{
              borderTop: "1px solid var(--color-it-border)",
              marginTop: "0.5rem",
              paddingTop: "0.5rem",
              display: "flex",
              justifyContent: "space-between",
              gap: "0.375rem",
            }}
          >
            <button
              type="button"
              className="it-btn it-btn-ghost it-btn-sm"
              onClick={() => {
                table.showAllColumns()
                setOpen(false)
              }}
            >
              {table.t("show_all_columns")}
            </button>
            {(resource.reorderableColumns || resource.resizableColumns) && (
              <button
                type="button"
                className="it-btn it-btn-ghost it-btn-sm"
                onClick={() => {
                  table.resetLayout()
                  setOpen(false)
                }}
              >
                <RotateCcwIcon size={12} />
                <span>{table.t("reset_columns")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
