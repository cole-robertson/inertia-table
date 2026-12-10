import {
  Fragment,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import type { ColumnRendererProps, FilterRendererProps } from "../core/renderers"
import type { TableColumn, TableResource } from "../core/types"
import { TableProvider } from "../headless/context"
import {
  useTableInstance,
  type ExpandedRowState,
  type UseTableInstanceReturn,
  type UseTableOptions,
} from "../headless/useTableInstance"
import { ActionModal } from "./ActionModal"
import { ActionsExportsDropdown, SelectionBanner } from "./BulkBar"
import { Cell } from "./Cell"
import { ColumnToggle } from "./ColumnToggle"
import { EmptyState } from "./EmptyState"
import { FilterBar, FilterButton } from "./FilterBar"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  RotateCcwIcon,
} from "./Icons"
import { Pagination } from "./Pagination"
import { SearchInput } from "./SearchInput"
import { ViewsMenu } from "./ViewsMenu"

export interface TableSlotProps<T = Record<string, unknown>> {
  instance: UseTableInstanceReturn<T>
  table: UseTableInstanceReturn<T>["table"]
  actions: UseTableInstanceReturn<T>["actions"]
  views: UseTableInstanceReturn<T>["views"]
  selection: UseTableInstanceReturn<T>["selection"]
}

export interface ExpandedRowSlotProps<T = Record<string, unknown>>
  extends ExpandedRowState {
  item: T
  rowKey: string
}

export interface TableProps<T = Record<string, unknown>>
  extends UseTableOptions<T> {
  resource: TableResource<T>
  /** Share an externally created `useTableInstance` */
  instance?: UseTableInstanceReturn<T>
  className?: string
  partClasses?: Record<string, string>

  // Render props (slots)
  topbar?: (props: TableSlotProps<T>) => ReactNode
  beforeSearch?: (props: TableSlotProps<T>) => ReactNode
  afterSearch?: (props: TableSlotProps<T>) => ReactNode
  beforeActions?: (props: TableSlotProps<T>) => ReactNode
  afterActions?: (props: TableSlotProps<T>) => ReactNode
  filters?: (props: TableSlotProps<T>) => ReactNode
  footer?: (props: TableSlotProps<T>) => ReactNode
  loading?: (props: TableSlotProps<T>) => ReactNode
  emptyState?: (props: TableSlotProps<T>) => ReactNode
  expandedRow?: (props: ExpandedRowSlotProps<T>) => ReactNode
  cell?: Record<string, (props: ColumnRendererProps<T>) => ReactNode>
  header?: Record<string, (props: { column: TableColumn }) => ReactNode>
  filter?: Record<string, (props: FilterRendererProps) => ReactNode>
}

export interface TableRef<T = Record<string, unknown>> {
  reload: () => void
  reset: () => void
  clearSelection: () => void
  toggleExpand: (rowKey: string) => void
  instance: UseTableInstanceReturn<T>
}

function TableInner<T = Record<string, unknown>>(
  props: TableProps<T>,
  ref: React.ForwardedRef<TableRef<T>>,
) {
  const internalInstance = useTableInstance(props.resource, props)
  const inst = props.instance ?? internalInstance
  const { resource, table, actions, views, expansion, selection, sticky } = inst

  const [editingFilter, setEditingFilter] = useState<string | null>(null)
  const [draggedCol, setDraggedCol] = useState<string | null>(null)
  const [containerWidth, setContainerWidth] = useState(1024)
  const isNarrow = containerWidth < 640
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })
  const selectAllRef = useRef<HTMLInputElement | null>(null)
  const scrollWrapRef = useRef<HTMLDivElement | null>(null)
  const tableElRef = useRef<HTMLTableElement | null>(null)
  const theadRef = useRef<HTMLTableSectionElement | null>(null)

  useImperativeHandle(
    ref,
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

  // Track container width for narrow-table responsive behavior & sticky safeguards
  useEffect(() => {
    const el = inst.tableContainerRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const updateWidth = () => {
      const w = el.getBoundingClientRect().width
      if (w > 0) setContainerWidth(w)
    }
    updateWidth()
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 1024
      if (width > 0) setContainerWidth(width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [inst.tableContainerRef])

  // Track horizontal scroll edges for conditional sticky shadows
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

  // Window / [scroll-region] sticky header via GPU translate3d so horizontal overflow-x:auto stays native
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

  // Disable sticky column pinning on narrow mobile viewports when pinned columns would starve scroll space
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

  const startResize = (
    e: React.MouseEvent,
    col: TableColumn,
  ) => {
    e.preventDefault()
    e.stopPropagation()
    const th = (e.currentTarget as HTMLElement).parentElement
    const startWidth = th?.getBoundingClientRect().width ?? 150
    const startX = e.clientX

    const onMove = (ev: MouseEvent) => {
      const delta = ev.clientX - startX
      table.setColumnWidth(col.attribute, startWidth + delta)
    }
    const onUp = () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }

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

  const alignStyle = (alignment: TableColumn["alignment"]): CSSProperties => ({
    textAlign:
      alignment === "right" ? "end" : alignment === "center" ? "center" : "start",
  })

  return (
    <TableProvider instance={inst}>
      <div
        ref={inst.tableContainerRef}
        className={`it-root ${mergedParts.root ?? ""} ${props.className ?? ""}`.trim()}
        data-table-name={resource.name}
      >
        {/* Screen-reader live region */}
        <div className="it-sr-only" aria-live="polite" aria-atomic="true">
          {table.announcement}
        </div>

        {/* Topbar */}
        {props.topbar ? (
          props.topbar(slotProps)
        ) : (
          <div className={`it-topbar ${mergedParts.topbar ?? ""}`.trim()}>
            <div className="it-topbar-group" style={{ flex: "1 1 auto" }}>
              {props.beforeSearch?.(slotProps)}
              <SearchInput />
              {props.afterSearch?.(slotProps)}
            </div>

            <div className="it-topbar-group it-topbar-actions">
              {props.beforeActions?.(slotProps)}
              <ViewsMenu />
              <ActionsExportsDropdown />
              <FilterButton onSelectFilter={(attr) => setEditingFilter(attr)} />
              <ColumnToggle />
              {table.isDirty && (
                <button
                  type="button"
                  className="it-btn it-btn-ghost"
                  onClick={table.resetAll}
                >
                  <RotateCcwIcon size={13} />
                  <span>{table.t("reset")}</span>
                </button>
              )}
              {props.afterActions?.(slotProps)}
            </div>
          </div>
        )}

        {/* Active Filters Bar */}
        {props.filters ? (
          props.filters(slotProps)
        ) : (
          <FilterBar
            editingFilter={editingFilter}
            onOpenEditor={(attr) => setEditingFilter(attr)}
            onCloseEditor={() => setEditingFilter(null)}
            customFilters={props.filter}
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
                      const canResize =
                        resource.resizableColumns && col.resizable !== false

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
                            cursor: canReorder ? "grab" : undefined,
                          }}
                          title={col.tooltip ?? undefined}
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
                          {props.header?.[col.attribute] ? (
                            props.header[col.attribute]!({ column: col })
                          ) : col.sortable ? (
                            <button
                              type="button"
                              style={{
                                background: "none",
                                border: "none",
                                color: "inherit",
                                font: "inherit",
                                cursor: "pointer",
                                padding: 0,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.25rem",
                              }}
                              onClick={(e) =>
                                table.toggleSort(col.attribute, e.shiftKey)
                              }
                            >
                              <span>{col.header}</span>
                              {sortDir === "asc" ? (
                                <ArrowUpIcon size={13} />
                              ) : sortDir === "desc" ? (
                                <ArrowDownIcon size={13} />
                              ) : (
                                <ArrowUpDownIcon size={12} style={{ opacity: 0.45 }} />
                              )}
                              {sortIdx !== null && (
                                <span
                                  style={{
                                    fontSize: "0.625rem",
                                    fontWeight: 700,
                                    color: "var(--color-it-accent)",
                                  }}
                                >
                                  {sortIdx}
                                </span>
                              )}
                            </button>
                          ) : (
                            <span>{col.header}</span>
                          )}

                          {canResize && (
                            <div
                              className="it-resizer"
                              onMouseDown={(e) => startResize(e, col)}
                              aria-hidden="true"
                            />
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

                      const dataAttrs: Record<string, string> = {}
                      if (rowMeta?.dataAttributes) {
                        for (const [k, v] of Object.entries(rowMeta.dataAttributes)) {
                          dataAttrs[`data-${k}`] = v
                        }
                      }

                      return (
                        <Fragment key={rowKey}>
                          <tr
                            data-selected={selected ? "true" : undefined}
                            style={{ cursor: rowUrl ? "pointer" : undefined }}
                            onMouseEnter={() => {
                              if (rowUrl) actions.prefetchUrl(rowUrl)
                            }}
                            onClick={() => {
                              if (rowUrl) actions.openRowUrl(rowUrl)
                            }}
                            {...dataAttrs}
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
                                    style={{ padding: "0.1875rem" }}
                                    aria-expanded={expanded}
                                    aria-label={expanded ? "Collapse row" : "Expand row"}
                                    onClick={() => expansion.toggleExpand(rowKey)}
                                  >
                                    {expanded ? (
                                      <ChevronDownIcon size={14} />
                                    ) : (
                                      <ChevronRightIcon size={14} />
                                    )}
                                  </button>
                                )}
                              </td>
                            )}

                            {table.visibleColumns.map((col) => {
                              const stickyInfo = getStickyStyle(col.attribute)
                              const width = table.columnWidths[col.attribute]
                              return (
                                <td
                                  key={col.attribute}
                                  className={`${stickyInfo.className} ${col.cellClass ?? ""}`.trim()}
                                  style={{
                                    ...alignStyle(col.alignment),
                                    ...stickyInfo.style,
                                    ...(width ? { width: `${width}px`, maxWidth: `${width}px` } : {}),
                                    ...(col.maxWidth && !width ? { maxWidth: `${col.maxWidth}px` } : {}),
                                  }}
                                >
                                  <Cell
                                    item={item}
                                    rowKey={rowKey}
                                    column={col}
                                    rowMeta={rowMeta}
                                    isNarrow={isNarrow}
                                    customCell={props.cell?.[col.attribute]}
                                  />
                                </td>
                              )
                            })}
                          </tr>

                          {expanded && (
                            <tr className="it-expanded-row">
                              <td
                                colSpan={Math.max(1, totalColSpan)}
                                style={{
                                  background: "var(--color-it-muted)",
                                  padding: "0.875rem 1.25rem",
                                }}
                              >
                                {props.expandedRow ? (
                                  props.expandedRow({
                                    item,
                                    rowKey,
                                    ...expansion.getExpandedState(rowKey),
                                  })
                                ) : (
                                  <DefaultExpandedRow
                                    state={expansion.getExpandedState(rowKey)}
                                  />
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })
                  )}
                </tbody>

                {hasAggregates && table.rows.length > 0 && (
                  <tfoot className={`it-tfoot ${mergedParts.tfoot ?? ""}`.trim()}>
                    <tr>
                      {resource.selectable && <td />}
                      {resource.expandable && <td />}
                      {table.visibleColumns.map((col) => {
                        const agg = resource.aggregates[col.attribute]
                        const stickyInfo = getStickyStyle(col.attribute)
                        return (
                          <td
                            key={col.attribute}
                            className={stickyInfo.className}
                            style={{
                              ...alignStyle(col.alignment),
                              ...stickyInfo.style,
                            }}
                          >
                            {agg ? agg.formatted : ""}
                          </td>
                        )
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}

          {props.footer ? props.footer(slotProps) : <Pagination />}
        </div>

        <ActionModal />
      </div>
    </TableProvider>
  )
}

function DefaultExpandedRow({ state }: { state: ExpandedRowState }) {
  if (state.loading) return <span role="status">Loading details...</span>
  if (state.error) {
    return (
      <div role="alert" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <span>Failed to load details: {state.error}</span>
        <button type="button" className="it-btn it-btn-sm" onClick={state.retry}>
          Retry
        </button>
      </div>
    )
  }
  if (state.data && typeof state.data === "object") {
    return (
      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(12rem, 1fr))",
          gap: "0.5rem 1rem",
          margin: 0,
        }}
      >
        {Object.entries(state.data as Record<string, unknown>).map(([k, v]) => (
          <div key={k}>
            <dt style={{ fontSize: "0.75rem", color: "var(--color-it-muted-foreground)" }}>
              {k}
            </dt>
            <dd style={{ margin: 0, fontWeight: 500 }}>
              {v !== null && v !== undefined ? String(v) : "—"}
            </dd>
          </div>
        ))}
      </dl>
    )
  }
  return null
}

export const Table = forwardRef(TableInner) as <T = Record<string, unknown>>(
  props: TableProps<T> & { ref?: React.ForwardedRef<TableRef<T>> },
) => ReturnType<typeof TableInner>
