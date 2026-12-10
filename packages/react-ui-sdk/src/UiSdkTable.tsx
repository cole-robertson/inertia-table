import * as PopoverPrimitive from "@ui-sdk/react/popover"
import * as SelectPrimitive from "@ui-sdk/react/select"
import {
  forwardRef,
  Fragment,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from "react"
import {
  ActionModal,
  Cell,
  EmptyState,
  SearchInput,
  SelectionBanner,
  TableSkeleton,
  renderIcon,
  type TableProps,
  type TableRef,
  type TableSlotProps,
} from "inertia-table-react"
import {
  TableProvider,
  useTableContext,
  useTableInstance,
  type ActiveFilter,
  type Clause,
  type TableColumn,
  type TableFilter,
} from "inertia-table-react/headless"
import {
  UiSdkFilterChip,
  UiSdkFilterChipBar,
  UiSdkFilterChipClear,
} from "./filter-chip-bar"
import {
  InertiaTableAgentBridge,
  type AgentActionEvent,
} from "./primitive"

export interface UiSdkTableProps<T = Record<string, unknown>>
  extends TableProps<T> {
  /** Accessible name exposed to `@ui-sdk/core/agent` and WebMCP hosts. */
  label?: string
  /** Text direction for RTL tables. */
  dir?: "ltr" | "rtl"
  /** Optional hook notified whenever an agent executes a table action. */
  onAgentAction?: (event: AgentActionEvent) => void
}

function alignStyle(alignment: TableColumn["alignment"]): CSSProperties {
  if (alignment === "center") return { textAlign: "center" }
  if (alignment === "right") return { textAlign: "end" }
  return { textAlign: "start" }
}

const POPOVER_CONTENT_CLASS =
  "it-popover z-50 bg-popover text-popover-foreground border border-border rounded-lg shadow-lg p-2 outline-hidden"

function UiSdkActionsMenu() {
  const { table, actions, selection } = useTableContext()
  const [open, setOpen] = useState(false)

  const hasBulk = actions.bulkActions.length > 0
  const hasExports = actions.exports.length > 0
  if (!hasBulk && !hasExports) return null

  return (
    <PopoverPrimitive.Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.PopoverTrigger
        aria-label={table.t("actions")}
        className="it-btn"
      >
        <span>{!hasBulk && hasExports ? table.t("exports") : table.t("actions")}</span>
        {selection.selectedCount > 0 && (
          <span className="it-badge it-badge-primary">{selection.selectedCount}</span>
        )}
        <span aria-hidden="true" style={{ fontSize: "0.7rem", opacity: 0.7 }}>▾</span>
      </PopoverPrimitive.PopoverTrigger>

      <PopoverPrimitive.PopoverContent
        align="end"
        sideOffset={6}
        className={POPOVER_CONTENT_CLASS}
        style={{ position: "static", minWidth: "14rem" }}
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
                      act.variant === "danger" ? "var(--color-it-danger)" : undefined,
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
                  {exp.icon && renderIcon(exp.icon)}
                  <span>{exp.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </PopoverPrimitive.PopoverContent>
    </PopoverPrimitive.Popover>
  )
}

function UiSdkColumnsMenu() {
  const { resource, table, sticky } = useTableContext()
  const [open, setOpen] = useState(false)

  const toggleableColumns = table.orderedColumns.filter(
    (c) => c.toggleable || c.stickable,
  )
  if (toggleableColumns.length === 0) return null

  const visibleAttrs = new Set(table.visibleColumns.map((c) => c.attribute))

  return (
    <PopoverPrimitive.Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.PopoverTrigger
        aria-label={table.t("columns")}
        className="it-btn"
      >
        <span>{table.t("columns")}</span>
      </PopoverPrimitive.PopoverTrigger>

      <PopoverPrimitive.PopoverContent
        align="end"
        sideOffset={6}
        className={POPOVER_CONTENT_CLASS}
        style={{ position: "static", minWidth: "15rem" }}
      >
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
                    className="it-checkbox"
                    checked={isVisible}
                    disabled={!col.toggleable}
                    onChange={() => table.toggleColumn(col.attribute)}
                  />
                  <span>{col.header || col.attribute}</span>
                </label>
                {col.stickable && isVisible && (
                  <button
                    type="button"
                    className="it-btn it-btn-ghost it-btn-sm"
                    style={{
                      padding: "0.1875rem 0.375rem",
                      color: isSticky
                        ? "var(--color-it-accent)"
                        : "var(--color-it-muted-foreground)",
                    }}
                    title={
                      isSticky ? table.t("unpin_column") : table.t("pin_column")
                    }
                    onClick={() => sticky.toggleStickyColumn(col.attribute)}
                  >
                    {isSticky ? "Pinned" : "Pin"}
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
              {table.t("reset_columns")}
            </button>
          )}
        </div>
      </PopoverPrimitive.PopoverContent>
    </PopoverPrimitive.Popover>
  )
}

function UiSdkViewsMenu() {
  const { resource, table, views } = useTableContext()
  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [makeDefault, setMakeDefault] = useState(false)

  if (!views.enabled) return null

  const allowCreate = resource.views?.allowCreate !== false
  const allowDelete = resource.views?.allowDelete !== false

  const handleSave = async () => {
    if (!newName.trim()) return
    await views.saveView(newName.trim(), makeDefault)
    setNewName("")
    setMakeDefault(false)
  }

  return (
    <PopoverPrimitive.Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.PopoverTrigger
        aria-label={table.t("views")}
        className="it-btn"
      >
        <span>{views.activeView?.name ?? table.t("views")}</span>
      </PopoverPrimitive.PopoverTrigger>

      <PopoverPrimitive.PopoverContent
        align="end"
        sideOffset={6}
        className={POPOVER_CONTENT_CLASS}
        style={{ position: "static", minWidth: "16rem", padding: "0.625rem" }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          {views.items.length === 0 ? (
            <div
              style={{
                fontSize: "0.75rem",
                color: "var(--color-it-muted-foreground)",
                padding: "0.25rem",
              }}
            >
              {table.t("no_views")}
            </div>
          ) : (
            views.items.map((v) => (
              <div
                key={String(v.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.25rem",
                }}
              >
                <button
                  type="button"
                  className="it-btn it-btn-ghost it-btn-sm"
                  style={{
                    flex: 1,
                    justifyContent: "flex-start",
                    fontWeight: views.activeView?.id === v.id ? 600 : 400,
                  }}
                  onClick={() => {
                    views.applyView(v)
                    setOpen(false)
                  }}
                >
                  {v.name}
                </button>
                {allowDelete && (
                  <button
                    type="button"
                    className="it-btn it-btn-ghost it-btn-sm"
                    aria-label={`Delete ${v.name}`}
                    onClick={() => void views.deleteView(v.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {allowCreate && (
          <div
            style={{
              borderTop: "1px solid var(--color-it-border)",
              marginTop: "0.5rem",
              paddingTop: "0.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.375rem",
            }}
          >
            <input
              type="text"
              className="it-input"
              placeholder={table.t("view_name_placeholder")}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSave()
              }}
            />
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                fontSize: "0.75rem",
                color: "var(--color-it-muted-foreground)",
              }}
            >
              <input
                type="checkbox"
                className="it-checkbox"
                checked={makeDefault}
                onChange={(e) => setMakeDefault(e.target.checked)}
              />
              <span>{table.t("set_as_default")}</span>
            </label>
            <button
              type="button"
              className="it-btn it-btn-primary it-btn-sm"
              disabled={views.isSavingView || !newName.trim()}
              onClick={() => void handleSave()}
            >
              {table.t("save_view")}
            </button>
          </div>
        )}
      </PopoverPrimitive.PopoverContent>
    </PopoverPrimitive.Popover>
  )
}

function UiSdkFiltersMenu({
  onSelectFilter,
}: {
  onSelectFilter: (attribute: string) => void
}) {
  const { resource, table } = useTableContext()
  const [open, setOpen] = useState(false)

  if (resource.filters.length === 0) return null

  const activeCount = table.activeFilters.length

  return (
    <PopoverPrimitive.Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.PopoverTrigger
        aria-label={table.t("filters")}
        className="it-btn"
      >
        <span>{table.t("filters")}</span>
        {activeCount > 0 && (
          <span className="it-badge it-badge-primary">{activeCount}</span>
        )}
      </PopoverPrimitive.PopoverTrigger>

      <PopoverPrimitive.PopoverContent
        align="end"
        sideOffset={6}
        className={POPOVER_CONTENT_CLASS}
        style={{ position: "static", minWidth: "13rem" }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
          {resource.filters.map((f) => {
            const isActive = table.activeFilters.some(
              (af) => af.attribute === f.attribute,
            )
            return (
              <button
                key={f.attribute}
                type="button"
                className="it-btn it-btn-ghost it-btn-sm"
                style={{
                  justifyContent: "space-between",
                  width: "100%",
                  fontWeight: isActive ? 600 : 400,
                }}
                onClick={() => {
                  setOpen(false)
                  if (f.lazyOptions && !table.filterOptions[f.attribute]?.length) {
                    void table.loadFilterOptions(f.attribute)
                  }
                  onSelectFilter(f.attribute)
                }}
              >
                <span>{f.label}</span>
                {isActive && <span className="it-badge it-badge-primary">•</span>}
              </button>
            )
          })}
        </div>
      </PopoverPrimitive.PopoverContent>
    </PopoverPrimitive.Popover>
  )
}

function UiSdkFilterEditor({
  filter,
  activeFilter,
  onClose,
}: {
  filter: TableFilter
  activeFilter?: ActiveFilter
  onClose: () => void
}) {
  const { table } = useTableContext()
  const [clause, setClause] = useState<Clause>(
    activeFilter?.clause ?? filter.defaultClause ?? filter.clauses[0] ?? "equals",
  )
  const [value, setValue] = useState<unknown>(
    activeFilter?.value ??
      (filter.multiple || clause === "in" || clause === "not_in" ? [] : ""),
  )

  const options = table.filterOptions[filter.attribute] ?? filter.options ?? []
  const loadingOptions = Boolean(table.loadingFilterOptions[filter.attribute])
  const isNullary = clause === "is_set" || clause === "is_not_set"

  const apply = () => {
    table.setFilter(filter.attribute, clause, value)
    onClose()
  }

  return (
    <div
      className="it-card"
      style={{
        padding: "0.75rem",
        marginBottom: "0.75rem",
        maxWidth: "24rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: "0.8125rem" }}>{filter.label}</strong>
        <button
          type="button"
          className="it-btn it-btn-ghost it-btn-sm"
          onClick={onClose}
          aria-label={table.t("cancel")}
        >
          ×
        </button>
      </div>

      {filter.clauses.length > 1 && (
        <select
          className="it-input"
          aria-label="Filter clause"
          value={clause}
          onChange={(e) => setClause(e.target.value as Clause)}
        >
          {filter.clauses.map((c) => (
            <option key={c} value={c}>
              {table.t(`clause_${c}`)}
            </option>
          ))}
        </select>
      )}

      {!isNullary && filter.type === "set" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
            maxHeight: "12rem",
            overflowY: "auto",
          }}
        >
          {loadingOptions ? (
            <span style={{ fontSize: "0.75rem", color: "var(--color-it-muted-foreground)" }}>
              {table.t("loading")}
            </span>
          ) : (
            options.map((opt) => {
              const selected = Array.isArray(value)
                ? value.map(String).includes(opt.value)
                : String(value) === opt.value
              return (
                <label
                  key={opt.value}
                  style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8125rem" }}
                >
                  <input
                    type="checkbox"
                    className="it-checkbox"
                    checked={selected}
                    onChange={() => {
                      const arr = Array.isArray(value) ? value.map(String) : []
                      setValue(
                        selected
                          ? arr.filter((v) => v !== opt.value)
                          : [...arr, opt.value],
                      )
                    }}
                  />
                  <span>{opt.label}</span>
                </label>
              )
            })
          )}
        </div>
      )}

      {!isNullary && filter.type === "boolean" && (
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            className="it-btn it-btn-sm"
            onClick={() => {
              table.setFilter(filter.attribute, "equals", true)
              onClose()
            }}
          >
            Yes
          </button>
          <button
            type="button"
            className="it-btn it-btn-sm"
            onClick={() => {
              table.setFilter(filter.attribute, "equals", false)
              onClose()
            }}
          >
            No
          </button>
        </div>
      )}

      {!isNullary && filter.type !== "set" && filter.type !== "boolean" && (
        <input
          type={filter.type === "numeric" ? "number" : filter.type === "date" ? "date" : "text"}
          className="it-input"
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") apply()
          }}
        />
      )}

      {filter.type !== "boolean" && (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.375rem" }}>
          <button type="button" className="it-btn it-btn-sm" onClick={onClose}>
            {table.t("cancel")}
          </button>
          <button type="button" className="it-btn it-btn-primary it-btn-sm" onClick={apply}>
            {table.t("apply")}
          </button>
        </div>
      )}
    </div>
  )
}

function UiSdkPagination() {
  const { resource, table, selection } = useTableContext()
  const [localPerPage, setLocalPerPage] = useState(table.perPage)

  useEffect(() => {
    setLocalPerPage(table.perPage)
  }, [table.perPage])

  if (!resource.pagination) return null

  const { results } = resource
  const currentPage = results.currentPage ?? table.page
  const lastPage = results.lastPage ?? 1
  const type = resource.paginationType ?? "full"

  return (
    <div className="it-pagination">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.75rem",
          color: "var(--color-it-muted-foreground)",
        }}
      >
        {resource.selectable ? (
          <span>
            {selection.selectedCount === 0
              ? table.t("no_rows_selected")
              : results.total
                ? table.t("selected_rows_of_total", {
                    count: selection.selectedCount,
                    total: results.total,
                  })
                : table.t("selected_rows", { count: selection.selectedCount })}
          </span>
        ) : (
          type === "full" &&
          results.from != null &&
          results.to != null &&
          results.total != null && (
            <span>
              {table.t("showing_results", {
                from: results.from,
                to: results.to,
                total: results.total,
              })}
            </span>
          )
        )}

        {resource.perPageOptions.length > 1 && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem" }}>
            <span>{table.t("rows_per_page")}</span>
            <SelectPrimitive.Select
              value={String(localPerPage)}
              onValueChange={(next) => {
                if (next) {
                  const n = Number(next)
                  setLocalPerPage(n)
                  table.setPerPage(n)
                }
              }}
            >
              <SelectPrimitive.SelectTrigger
                aria-label={table.t("rows_per_page")}
                className="it-btn it-btn-sm"
              >
                <SelectPrimitive.SelectValue />
                <span aria-hidden="true" style={{ fontSize: "0.7rem", opacity: 0.7 }}>▾</span>
              </SelectPrimitive.SelectTrigger>
              <SelectPrimitive.SelectContent
                align="start"
                sideOffset={4}
                className={POPOVER_CONTENT_CLASS}
                style={{ position: "static", minWidth: "4.5rem" }}
              >
                {resource.perPageOptions.map((opt) => (
                  <SelectPrimitive.SelectItem
                    key={opt}
                    value={String(opt)}
                    className="it-btn it-btn-ghost it-btn-sm"
                    style={{ width: "100%", justifyContent: "flex-start" }}
                  >
                    <SelectPrimitive.SelectItemText>
                      {opt}
                    </SelectPrimitive.SelectItemText>
                  </SelectPrimitive.SelectItem>
                ))}
              </SelectPrimitive.SelectContent>
            </SelectPrimitive.Select>
          </div>
        )}
      </div>

      <div className="it-pagination-controls" style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
        {type === "cursor" ? (
          <>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={!results.prevCursor || table.isNavigating}
              onClick={() => table.goToCursor(results.prevCursor ?? null)}
            >
              {table.t("previous_page")}
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={!results.nextCursor || table.isNavigating}
              onClick={() => table.goToCursor(results.nextCursor ?? null)}
            >
              {table.t("next_page")}
            </button>
          </>
        ) : (
          <>
            <span style={{ color: "var(--color-it-muted-foreground)", marginInlineEnd: "0.25rem" }}>
              {type === "simple"
                ? table.t("page_simple", { current: currentPage })
                : table.t("page_of", { current: currentPage, last: lastPage })}
            </span>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage <= 1 || table.isNavigating}
              aria-label={table.t("previous_page")}
              onClick={() => table.goToPage(currentPage - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={
                (type === "simple" ? !results.hasMore : currentPage >= lastPage) ||
                table.isNavigating
              }
              aria-label={table.t("next_page")}
              onClick={() => table.goToPage(currentPage + 1)}
            >
              ›
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function UiSdkTableInner<T = Record<string, unknown>>(
  props: UiSdkTableProps<T>,
  forwardedRef: ForwardedRef<TableRef<T>>,
) {
  const { resource, label, onAgentAction } = props
  const internalInstance = useTableInstance<T>(resource, props)
  const inst = props.instance ?? internalInstance

  const { table, selection, actions, expansion, sticky, views } = inst
  const [editingFilter, setEditingFilter] = useState<string | null>(null)
  const [draggedCol, setDraggedCol] = useState<string | null>(null)
  const [containerWidth, setContainerWidth] = useState(1024)
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })
  const isNarrow = containerWidth < 640
  const rootRef = useRef<HTMLDivElement | null>(null)
  const scrollWrapRef = useRef<HTMLDivElement | null>(null)
  const tableElRef = useRef<HTMLTableElement | null>(null)
  const theadRef = useRef<HTMLTableSectionElement | null>(null)
  const selectAllRef = useRef<HTMLInputElement | null>(null)

  useImperativeHandle(
    forwardedRef,
    () => ({
      reload: table.reload,
      reset: table.resetAll,
      clearSelection: selection.clear,
      toggleExpand: expansion.toggleExpand,
      instance: inst,
    }),
    [table.reload, table.resetAll, selection.clear, expansion.toggleExpand, inst],
  )

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selection.isPageIndeterminate
    }
  }, [selection.isPageIndeterminate])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const wrap = scrollWrapRef.current
    if (!wrap) return
    const updateEdges = () => {
      const left = wrap.scrollLeft > 1
      const right = wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 1
      setScrollEdges((prev) =>
        prev.left === left && prev.right === right ? prev : { left, right },
      )
    }
    updateEdges()
    wrap.addEventListener("scroll", updateEdges, { passive: true })
    window.addEventListener("resize", updateEdges, { passive: true })
    return () => {
      wrap.removeEventListener("scroll", updateEdges)
      window.removeEventListener("resize", updateEdges)
    }
  }, [table.visibleColumns.length, table.rows.length, containerWidth])

  useEffect(() => {
    if (!resource.stickyHeader) {
      if (theadRef.current) {
        theadRef.current.style.transform = ""
        delete theadRef.current.dataset.stuck
      }
      return
    }
    const tableEl = tableElRef.current
    const theadEl = theadRef.current
    if (!tableEl || !theadEl || typeof window === "undefined") return
    const scrollRegion = tableEl.closest<HTMLElement>("[scroll-region]")
    let rafId = 0

    const sync = () => {
      rafId = 0
      const tableRect = tableEl.getBoundingClientRect()
      const theadHeight = theadEl.getBoundingClientRect().height || 40
      const cssStickyTop = Number.parseFloat(
        getComputedStyle(tableEl).getPropertyValue("--it-sticky-top") || "0",
      )
      const anchorTop = scrollRegion
        ? scrollRegion.getBoundingClientRect().top + cssStickyTop
        : cssStickyTop
      const maxOffset = Math.max(0, tableRect.height - theadHeight)
      const rawOffset = anchorTop - tableRect.top
      const offset = Math.max(0, Math.min(maxOffset, rawOffset))

      if (offset > 0.5) {
        theadEl.style.transform = `translate3d(0, ${Math.round(offset)}px, 0)`
        theadEl.dataset.stuck = "true"
      } else {
        theadEl.style.transform = ""
        delete theadEl.dataset.stuck
      }
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync)
    }
    sync()
    const target: EventTarget = scrollRegion ?? window
    target.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      target.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      theadEl.style.transform = ""
      delete theadEl.dataset.stuck
    }
  }, [resource.stickyHeader, table.rows.length])

  const pinnedColsActive = (() => {
    if (sticky.leftPinned.length === 0 && sticky.rightPinned.length === 0) {
      return false
    }
    if (!isNarrow) return true
    const lastLeft = sticky.leftPinned[sticky.leftPinned.length - 1]
    const leftTotal = lastLeft
      ? (sticky.leftOffsets[lastLeft] ?? 0) + (table.columnWidths[lastLeft] ?? 120)
      : 0
    const firstRight = sticky.rightPinned[0]
    const rightTotal = firstRight
      ? (sticky.rightOffsets[firstRight] ?? 0) + (table.columnWidths[firstRight] ?? 80)
      : 0
    return leftTotal + rightTotal < containerWidth * 0.45
  })()

  const mergedParts = {
    ...(resource.partClasses ?? {}),
    ...(props.partClasses ?? {}),
  }

  const slotProps: TableSlotProps<T> = {
    instance: inst,
    table,
    actions,
    views,
    selection,
  }

  const hasAggregates = Object.keys(resource.aggregates ?? {}).length > 0
  const totalColSpan =
    table.visibleColumns.length +
    (resource.selectable ? 1 : 0) +
    (resource.expandable ? 1 : 0)

  const getStickyStyle = (attr: string): { className: string; style: CSSProperties } => {
    if (!pinnedColsActive) return { className: "", style: {} }
    const leftIdx = sticky.leftPinned.indexOf(attr)
    if (leftIdx !== -1) {
      const isEdge = leftIdx === sticky.leftPinned.length - 1
      return {
        className: `it-sticky-left ${isEdge ? "it-sticky-left-edge" : ""}`,
        style: { insetInlineStart: `${sticky.leftOffsets[attr] ?? 0}px` },
      }
    }
    const rightIdx = sticky.rightPinned.indexOf(attr)
    if (rightIdx !== -1) {
      const isEdge = rightIdx === 0
      return {
        className: `it-sticky-right ${isEdge ? "it-sticky-right-edge" : ""}`,
        style: { insetInlineEnd: `${sticky.rightOffsets[attr] ?? 0}px` },
      }
    }
    return { className: "", style: {} }
  }

  const activeFilterKeys = table.activeFilters.map((f) => f.attribute)
  const filterDefToEdit = editingFilter
    ? resource.filters.find((f) => f.attribute === editingFilter) ?? null
    : null
  const activeFilterToEdit = editingFilter
    ? table.activeFilters.find((f) => f.attribute === editingFilter)
    : undefined

  return (
    <TableProvider instance={inst}>
      <InertiaTableAgentBridge
        instance={inst}
        label={label}
        dir={props.dir}
        onAgentAction={onAgentAction}
        className={`it-root ${mergedParts.root ?? ""} ${props.className ?? ""}`.trim()}
      >
        <div ref={rootRef} data-table-name={resource.name}>
          {/* Top Bar */}
          <div className={`it-topbar ${mergedParts.topbar ?? ""}`.trim()}>
            <SearchInput />

            <div className="it-topbar-group it-topbar-actions">
              {props.beforeActions?.(slotProps)}
              <UiSdkActionsMenu />
              {props.afterActions?.(slotProps)}
              <UiSdkFiltersMenu onSelectFilter={(attr) => setEditingFilter(attr)} />
              <UiSdkColumnsMenu />
              <UiSdkViewsMenu />
            </div>
          </div>

          {/* Active Filters Chip Bar (@ui-sdk/core roving-focus + focus recovery) */}
          {activeFilterKeys.length > 0 && (
            <UiSdkFilterChipBar
              aria-label="Active filters"
              value={activeFilterKeys}
              onValueChange={(nextKeys) => {
                if (nextKeys.length === 0) {
                  table.resetFilters()
                } else {
                  for (const key of activeFilterKeys) {
                    if (!nextKeys.includes(key)) table.removeFilter(key)
                  }
                }
              }}
              className="mb-3"
            >
              {table.activeFilters.map((af) => {
                const def = resource.filters.find((f) => f.attribute === af.attribute)
                if (!def) return null
                const formattedVal = Array.isArray(af.value)
                  ? af.value.join(", ")
                  : String(af.value ?? "")
                return (
                  <UiSdkFilterChip key={af.attribute} value={af.attribute}>
                    <strong>{def.label}</strong>
                    <span style={{ color: "var(--color-it-muted-foreground)" }}>
                      {table.t(`clause_${af.clause}`)}
                    </span>
                    {af.clause !== "is_set" && af.clause !== "is_not_set" && (
                      <span>{formattedVal}</span>
                    )}
                    <span aria-hidden="true" style={{ opacity: 0.7 }}>×</span>
                  </UiSdkFilterChip>
                )
              })}
              <UiSdkFilterChipClear>{table.t("reset_filters")}</UiSdkFilterChipClear>
            </UiSdkFilterChipBar>
          )}

          {filterDefToEdit && (
            <UiSdkFilterEditor
              filter={filterDefToEdit}
              activeFilter={activeFilterToEdit}
              onClose={() => setEditingFilter(null)}
            />
          )}

          {/* Table Card */}
          <div className={`it-card ${mergedParts.table ?? ""}`.trim()}>
            {actions.isPerformingAction &&
              (props.loading ? (
                props.loading(slotProps)
              ) : (
                <div className="it-loading-overlay" role="status">
                  <span className="it-btn">{table.t("loading")}</span>
                </div>
              ))}

            <SelectionBanner />

            {table.isDefaultEmpty && resource.emptyState ? (
              props.emptyState ? (
                props.emptyState(slotProps)
              ) : (
                <EmptyState
                  emptyState={resource.emptyState}
                  onAction={actions.openRowUrl}
                />
              )
            ) : (
              <div
                ref={scrollWrapRef}
                className="it-scroll-wrap"
                data-scroll-left={scrollEdges.left ? "true" : undefined}
                data-scroll-right={scrollEdges.right ? "true" : undefined}
              >
                <table ref={tableElRef} className="it-table">
                  <thead
                    ref={theadRef}
                    className={`it-thead ${mergedParts.thead ?? ""}`.trim()}
                  >
                    <tr>
                      {resource.selectable && (
                        <th
                          ref={(el) => {
                            if (el) {
                              sticky.registerColumnWidth(
                                "__select__",
                                el.getBoundingClientRect().width,
                              )
                            }
                          }}
                          style={{
                            width: "2.5rem",
                            textAlign: "center",
                            ...(pinnedColsActive && sticky.leftPinned.length > 0
                              ? { position: "sticky", insetInlineStart: 0, zIndex: 35 }
                              : {}),
                          }}
                        >
                          <input
                            ref={selectAllRef}
                            type="checkbox"
                            className="it-checkbox"
                            aria-label="Select all rows on page"
                            checked={selection.isPageSelected}
                            onChange={selection.togglePage}
                          />
                        </th>
                      )}

                      {resource.expandable && (
                        <th
                          ref={(el) => {
                            if (el) {
                              sticky.registerColumnWidth(
                                "__expand__",
                                el.getBoundingClientRect().width,
                              )
                            }
                          }}
                          style={{
                            width: "2.25rem",
                            ...(pinnedColsActive && sticky.leftPinned.length > 0
                              ? {
                                  position: "sticky",
                                  insetInlineStart: resource.selectable
                                    ? `${sticky.selectColumnWidth}px`
                                    : 0,
                                  zIndex: 35,
                                }
                              : {}),
                          }}
                        />
                      )}

                      {table.visibleColumns.map((col) => {
                        const sortDir = table.getSortDirection(col.attribute)
                        const sortIdx = table.getSortIndex(col.attribute)
                        const stickyInfo = getStickyStyle(col.attribute)
                        const width = table.columnWidths[col.attribute]
                        const canReorder =
                          resource.reorderableColumns && col.reorderable !== false

                        return (
                          <th
                            key={col.attribute}
                            className={`${stickyInfo.className} ${col.headerClass ?? ""}`.trim()}
                            style={{
                              ...alignStyle(col.alignment),
                              ...stickyInfo.style,
                              ...(width ? { width: `${width}px`, minWidth: `${width}px` } : {}),
                              ...(col.minWidth && !width ? { minWidth: `${col.minWidth}px` } : {}),
                              ...(col.maxWidth ? { maxWidth: `${col.maxWidth}px` } : {}),
                            }}
                            aria-sort={
                              sortDir === "asc"
                                ? "ascending"
                                : sortDir === "desc"
                                  ? "descending"
                                  : undefined
                            }
                            draggable={canReorder}
                            onDragStart={() => {
                              if (canReorder) setDraggedCol(col.attribute)
                            }}
                            onDragOver={(e) => {
                              if (canReorder && draggedCol) e.preventDefault()
                            }}
                            onDrop={() => {
                              if (canReorder && draggedCol) {
                                table.reorderColumns(draggedCol, col.attribute)
                                setDraggedCol(null)
                              }
                            }}
                            onDragEnd={() => setDraggedCol(null)}
                            ref={(el) => {
                              if (el && sticky.stickyColumns.includes(col.attribute)) {
                                sticky.registerColumnWidth(
                                  col.attribute,
                                  el.getBoundingClientRect().width,
                                )
                              }
                            }}
                          >
                            {col.sortable ? (
                              <button
                                type="button"
                                onClick={(e) =>
                                  table.toggleSort(
                                    col.attribute,
                                    e.shiftKey && resource.multiSort,
                                  )
                                }
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.25rem",
                                  background: "none",
                                  border: "none",
                                  color: sortDir
                                    ? "var(--color-it-strong-foreground)"
                                    : "inherit",
                                  font: "inherit",
                                  cursor: "pointer",
                                  padding: 0,
                                }}
                              >
                                <span>{col.header}</span>
                                <span
                                  aria-hidden="true"
                                  style={{ fontSize: "0.7rem", opacity: sortDir ? 1 : 0.45 }}
                                >
                                  {sortDir === "asc" ? "↑" : sortDir === "desc" ? "↓" : "↕"}
                                </span>
                                {sortIdx && (
                                  <span style={{ fontSize: "0.625rem", opacity: 0.7 }}>
                                    {sortIdx}
                                  </span>
                                )}
                              </button>
                            ) : (
                              <span>{col.header}</span>
                            )}
                          </th>
                        )
                      })}
                    </tr>
                  </thead>

                  <tbody
                    className={`it-tbody ${mergedParts.tbody ?? ""}`.trim()}
                    style={{ opacity: table.isNavigating ? 0.6 : 1, transition: "opacity 120ms ease" }}
                  >
                    {table.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={Math.max(1, totalColSpan)}
                          style={{
                            textAlign: "center",
                            padding: "2.5rem 1rem",
                            color: "var(--color-it-muted-foreground)",
                          }}
                        >
                          {table.t("no_results")}
                        </td>
                      </tr>
                    ) : (
                      table.rows.map((item, rowIdx) => {
                        const rowKey = table.getRowKey(item) || String(rowIdx)
                        const rowMeta = resource.rowMeta[rowKey]
                        const selected = selection.isRowSelected(rowKey)
                        const selectable = selection.isRowSelectable(rowKey)
                        const canExpand =
                          resource.expandable && rowMeta?.expandable !== false
                        const expanded = expansion.isExpanded(rowKey)
                        const rowUrl = rowMeta?.url

                        return (
                          <Fragment key={rowKey}>
                            <tr
                              data-selected={selected ? "true" : undefined}
                              style={{ cursor: rowUrl ? "pointer" : undefined }}
                              onClick={() => {
                                if (rowUrl) actions.openRowUrl(rowUrl)
                              }}
                            >
                              {resource.selectable && (
                                <td
                                  style={{
                                    textAlign: "center",
                                    ...(pinnedColsActive && sticky.leftPinned.length > 0
                                      ? { position: "sticky", insetInlineStart: 0, zIndex: 15 }
                                      : {}),
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    className="it-checkbox"
                                    aria-label={`Select row ${rowKey}`}
                                    disabled={!selectable}
                                    checked={selected}
                                    onChange={() => selection.toggleRow(rowKey)}
                                  />
                                </td>
                              )}

                              {resource.expandable && (
                                <td
                                  style={{
                                    textAlign: "center",
                                    ...(pinnedColsActive && sticky.leftPinned.length > 0
                                      ? {
                                          position: "sticky",
                                          insetInlineStart: resource.selectable
                                            ? `${sticky.selectColumnWidth}px`
                                            : 0,
                                          zIndex: 15,
                                        }
                                      : {}),
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {canExpand && (
                                    <button
                                      type="button"
                                      className="it-btn it-btn-ghost it-btn-sm"
                                      aria-label={expanded ? "Collapse row" : "Expand row"}
                                      aria-expanded={expanded}
                                      onClick={() => expansion.toggleExpand(rowKey)}
                                      style={{ padding: "0.1875rem 0.375rem" }}
                                    >
                                      {expanded ? "▾" : "▸"}
                                    </button>
                                  )}
                                </td>
                              )}

                              {table.visibleColumns.map((col: TableColumn) => {
                                const stickyInfo = getStickyStyle(col.attribute)
                                const width = table.columnWidths[col.attribute]
                                const customCell = props.cell?.[col.attribute]
                                return (
                                  <td
                                    key={col.attribute}
                                    className={`${stickyInfo.className} ${col.cellClass ?? ""}`.trim()}
                                    style={{
                                      ...alignStyle(col.alignment),
                                      ...stickyInfo.style,
                                      ...(width ? { width: `${width}px`, minWidth: `${width}px` } : {}),
                                      ...(col.maxWidth ? { maxWidth: `${col.maxWidth}px` } : {}),
                                    }}
                                  >
                                    <Cell
                                      item={item}
                                      rowKey={rowKey}
                                      column={col}
                                      rowMeta={rowMeta}
                                      isNarrow={isNarrow}
                                      customCell={customCell}
                                    />
                                  </td>
                                )
                              })}
                            </tr>

                            {expanded && (() => {
                              const expState = expansion.getExpandedState(rowKey)
                              return (
                                <tr>
                                  <td
                                    colSpan={Math.max(1, totalColSpan)}
                                    style={{
                                      background: "var(--color-it-muted)",
                                      padding: "0.75rem 1rem",
                                    }}
                                  >
                                    {props.expandedRow ? (
                                      props.expandedRow({
                                        item,
                                        rowKey,
                                        ...expState,
                                      })
                                    ) : (
                                      <pre style={{ margin: 0, fontSize: "0.75rem", overflowX: "auto" }}>
                                        {JSON.stringify(expState.data ?? item, null, 2)}
                                      </pre>
                                    )}
                                  </td>
                                </tr>
                              )
                            })()}
                          </Fragment>
                        )
                      })
                    )}
                  </tbody>

                  {hasAggregates && (
                    <tfoot className={`it-tfoot ${mergedParts.tfoot ?? ""}`.trim()}>
                      <tr>
                        {resource.selectable && <td />}
                        {resource.expandable && <td />}
                        {table.visibleColumns.map((col) => {
                          const agg = resource.aggregates[col.attribute]
                          return (
                            <td key={col.attribute} style={alignStyle(col.alignment)}>
                              {agg ? (
                                <span>{agg.formatted ?? String(agg.value ?? "")}</span>
                              ) : null}
                            </td>
                          )
                        })}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}

            <UiSdkPagination />
          </div>

          {props.footer?.(slotProps)}
          <ActionModal />
        </div>
      </InertiaTableAgentBridge>
    </TableProvider>
  )
}

export const UiSdkTable = forwardRef(UiSdkTableInner) as <
  T = Record<string, unknown>,
>(
  props: UiSdkTableProps<T> & { ref?: ForwardedRef<TableRef<T>> },
) => ReactElement

export { TableSkeleton }
