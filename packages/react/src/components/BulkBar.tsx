import { useRef, useState } from "react"
import { useTableContext } from "../headless/context"
import { ChevronDownIcon, DownloadIcon, renderIcon } from "./Icons"
import { Popover } from "./Popover"

export function ActionsExportsDropdown() {
  const { table, actions, selection } = useTableContext()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  const hasBulk = actions.bulkActions.length > 0
  const hasExports = actions.exports.length > 0
  if (!hasBulk && !hasExports) return null

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="it-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {!hasBulk && hasExports ? (
          <>
            <DownloadIcon size={14} />
            <span>{table.t("exports")}</span>
          </>
        ) : (
          <>
            <span>{table.t("actions")}</span>
            {selection.selectedCount > 0 && (
              <span className="it-badge it-badge-primary">
                {selection.selectedCount}
              </span>
            )}
          </>
        )}
        <ChevronDownIcon size={13} />
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        align="end"
        minWidth="14rem"
      >
        {hasBulk && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
            {selection.selectedCount === 0 && (
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--color-it-muted-foreground)",
                  padding: "0.25rem 0.5rem 0.375rem",
                }}
              >
                {table.t("no_rows_selected")}
              </div>
            )}
            {actions.bulkActions.map((act) => {
              const disabled = selection.selectedCount === 0
              return (
                <button
                  key={act.key}
                  type="button"
                  className="it-btn it-btn-ghost it-btn-sm"
                  disabled={disabled}
                  style={{
                    justifyContent: "flex-start",
                    width: "100%",
                    color:
                      act.variant === "danger"
                        ? "var(--color-it-danger)"
                        : undefined,
                  }}
                  onClick={() => {
                    setOpen(false)
                    void actions.runAction(act)
                  }}
                >
                  {act.icon && renderIcon(act.icon)}
                  <span>{act.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {hasBulk && hasExports && (
          <div
            style={{
              borderTop: "1px solid var(--color-it-border)",
              margin: "0.375rem 0",
            }}
          />
        )}

        {hasExports && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
            {actions.exports.map((exp) => {
              const disabled = Boolean(
                exp.selectedOnly && selection.selectedCount === 0,
              )
              return (
                <button
                  key={exp.key}
                  type="button"
                  className="it-btn it-btn-ghost it-btn-sm"
                  disabled={disabled}
                  style={{ justifyContent: "flex-start", width: "100%" }}
                  onClick={() => {
                    setOpen(false)
                    void actions.runExport(exp)
                  }}
                >
                  {exp.icon ? renderIcon(exp.icon) : <DownloadIcon size={13} />}
                  <span>{exp.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </Popover>
    </div>
  )
}

export function SelectionBanner() {
  const { resource, table, selection } = useTableContext()

  if (!resource.selectable || selection.selectedCount === 0) return null

  const total = resource.results.total ?? table.rows.length
  const canSelectAllAcrossPages =
    resource.bulkSelectionType === "all" &&
    !selection.allSelected &&
    total > table.rows.length &&
    selection.isPageSelected

  return (
    <div
      className="it-selection-banner"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem",
        padding: "0.5rem 0.875rem",
        background: "var(--color-it-accent-subtle)",
        borderBottom: "1px solid var(--color-it-border)",
        fontSize: "0.8125rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <strong>
          {total > 0
            ? table.t("selected_rows_of_total", {
                count: selection.selectedCount,
                total,
              })
            : table.t("selected_rows", { count: selection.selectedCount })}
        </strong>
        {canSelectAllAcrossPages && (
          <button
            type="button"
            className="it-btn it-btn-sm"
            onClick={selection.selectAll}
          >
            {table.t("select_all_rows", { total })}
          </button>
        )}
      </div>
      <button
        type="button"
        className="it-btn it-btn-ghost it-btn-sm"
        onClick={selection.clear}
      >
        {table.t("clear_selection")}
      </button>
    </div>
  )
}
