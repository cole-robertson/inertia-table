import { useRef, useState, type ReactNode, type RefObject } from "react"
import { getFilterRenderer, type FilterRendererProps } from "../core/renderers"
import type { ActiveFilter, Clause, TableFilter } from "../core/types"
import { useTableContext } from "../headless/context"
import { FilterIcon, XIcon } from "./Icons"
import { Popover } from "./Popover"

export interface FilterBarProps {
  customFilters?: Record<string, (props: FilterRendererProps) => ReactNode>
}

export function FilterButton({
  onSelectFilter,
}: {
  onSelectFilter: (attribute: string) => void
}) {
  const { resource, table } = useTableContext()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  if (resource.filters.length === 0) return null

  const activeCount = table.activeFilters.length

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="it-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <FilterIcon size={14} />
        <span>{table.t("filters")}</span>
        {activeCount > 0 && (
          <span className="it-badge it-badge-primary">{activeCount}</span>
        )}
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        align="end"
        minWidth="13rem"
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
                {isActive && (
                  <span className="it-badge it-badge-primary">•</span>
                )}
              </button>
            )
          })}
        </div>
      </Popover>
    </div>
  )
}

export function FilterBar({
  editingFilter,
  onCloseEditor,
  onOpenEditor,
  customFilters,
}: FilterBarProps & {
  editingFilter: string | null
  onOpenEditor: (attribute: string) => void
  onCloseEditor: () => void
}) {
  const { resource, table } = useTableContext()

  const activeMap = new Map(
    table.activeFilters.map((f) => [f.attribute, f]),
  )

  const filterToEdit = editingFilter
    ? resource.filters.find((f) => f.attribute === editingFilter) ?? null
    : null

  if (table.activeFilters.length === 0 && !filterToEdit) return null

  return (
    <div
      className="it-filters-bar"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.5rem",
        marginBottom: "0.75rem",
      }}
    >
      {table.activeFilters.map((af) => {
        const def = resource.filters.find((f) => f.attribute === af.attribute)
        if (!def) return null
        return (
          <ActiveFilterChip
            key={af.attribute}
            def={def}
            af={af}
            isEditing={filterToEdit?.attribute === af.attribute}
            customFilters={customFilters}
            onOpenEditor={onOpenEditor}
            onCloseEditor={onCloseEditor}
          />
        )
      })}

      {filterToEdit && !activeMap.has(filterToEdit.attribute) && (
        <PendingFilterChip
          filter={filterToEdit}
          customFilters={customFilters}
          onCloseEditor={onCloseEditor}
        />
      )}

      {table.activeFilters.length > 0 && (
        <button
          type="button"
          className="it-btn it-btn-ghost it-btn-sm"
          onClick={table.resetFilters}
        >
          {table.t("reset_filters")}
        </button>
      )}
    </div>
  )
}

function formatFilterValue(
  def: TableFilter,
  af: ActiveFilter,
  options: { value: string; label: string }[],
): string {
  const optMap = new Map(options.map((o) => [o.value, o.label]))
  if (Array.isArray(af.value)) {
    if (af.clause === "between") {
      return `${af.value[0] ?? ""} – ${af.value[1] ?? ""}`
    }
    return af.value.map((v) => optMap.get(String(v)) ?? String(v)).join(", ")
  }
  if (def.type === "boolean") {
    return String(af.value) === "true" || af.value === true ? "Yes" : "No"
  }
  return optMap.get(String(af.value)) ?? String(af.value ?? "")
}

function ActiveFilterChip({
  def,
  af,
  isEditing,
  customFilters,
  onOpenEditor,
  onCloseEditor,
}: {
  def: TableFilter
  af: ActiveFilter
  isEditing: boolean
  customFilters?: Record<string, (props: FilterRendererProps) => ReactNode>
  onOpenEditor: (attribute: string) => void
  onCloseEditor: () => void
}) {
  const { table } = useTableContext()
  const chipRef = useRef<HTMLDivElement | null>(null)
  return (
    <div ref={chipRef} style={{ position: "relative" }}>
      <span className="it-chip">
        <button
          type="button"
          style={{
            background: "none",
            border: "none",
            color: "inherit",
            padding: 0,
            cursor: "pointer",
            display: "inline-flex",
            gap: "0.25rem",
            alignItems: "center",
            fontSize: "inherit",
          }}
          onClick={() => {
            if (def.lazyOptions && !table.filterOptions[def.attribute]?.length) {
              void table.loadFilterOptions(def.attribute)
            }
            onOpenEditor(def.attribute)
          }}
        >
          <strong>{def.label}</strong>
          <span style={{ color: "var(--color-it-muted-foreground)" }}>
            {table.t(`clause_${af.clause}`)}
          </span>
          {af.clause !== "is_set" && af.clause !== "is_not_set" && (
            <span>{formatFilterValue(def, af, table.filterOptions[def.attribute] ?? [])}</span>
          )}
        </button>
        <button
          type="button"
          aria-label={`Remove ${def.label} filter`}
          style={{
            background: "none",
            border: "none",
            color: "var(--color-it-muted-foreground)",
            cursor: "pointer",
            padding: 0,
            display: "flex",
          }}
          onClick={() => table.removeFilter(af.attribute)}
        >
          <XIcon size={12} />
        </button>
      </span>

      {isEditing && (
        <FilterEditorPopover
          anchorRef={chipRef}
          filter={def}
          activeFilter={af}
          customFilters={customFilters}
          onClose={onCloseEditor}
        />
      )}
    </div>
  )
}

function PendingFilterChip({
  filter,
  customFilters,
  onCloseEditor,
}: {
  filter: TableFilter
  customFilters?: Record<string, (props: FilterRendererProps) => ReactNode>
  onCloseEditor: () => void
}) {
  const chipRef = useRef<HTMLDivElement | null>(null)
  return (
    <div ref={chipRef} style={{ position: "relative" }}>
      <span className="it-chip">
        <strong>{filter.label}</strong>
      </span>
      <FilterEditorPopover
        anchorRef={chipRef}
        filter={filter}
        activeFilter={undefined}
        customFilters={customFilters}
        onClose={onCloseEditor}
      />
    </div>
  )
}

function FilterEditorPopover({
  anchorRef,
  filter,
  activeFilter,
  customFilters,
  onClose,
}: {
  anchorRef: RefObject<HTMLElement | null>
  filter: TableFilter
  activeFilter?: ActiveFilter
  customFilters?: Record<string, (props: FilterRendererProps) => ReactNode>
  onClose: () => void
}) {
  const { table } = useTableContext()
  const [clause, setClause] = useState<Clause>(
    activeFilter?.clause ?? filter.defaultClause ?? filter.clauses[0] ?? "equals",
  )
  const [value, setValue] = useState<unknown>(
    activeFilter?.value ?? (filter.multiple || clause === "in" || clause === "not_in" ? [] : ""),
  )
  const [optionSearch, setOptionSearch] = useState("")

  const options = table.filterOptions[filter.attribute] ?? filter.options ?? []
  const loadingOptions = Boolean(table.loadingFilterOptions[filter.attribute])

  const rendererProps: FilterRendererProps = {
    filter,
    activeFilter,
    options,
    loadingOptions,
    onChange: (nextClause, nextVal) => {
      table.setFilter(filter.attribute, nextClause, nextVal)
      onClose()
    },
    onRemove: () => {
      table.removeFilter(filter.attribute)
      onClose()
    },
  }

  const localSlot = customFilters?.[filter.attribute]
  const registered = getFilterRenderer(filter.type)

  const handleApply = () => {
    table.setFilter(filter.attribute, clause, value)
    onClose()
  }

  const isNullary = clause === "is_set" || clause === "is_not_set"
  const isBetween = clause === "between"

  return (
    <Popover
      open
      onClose={onClose}
      anchorRef={anchorRef}
      align="start"
      minWidth="17rem"
      style={{ padding: "0.75rem" }}
    >
      {localSlot ? (
        localSlot(rendererProps)
      ) : registered ? (
        (() => {
          const Comp = registered
          return <Comp {...rendererProps} />
        })()
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div style={{ fontWeight: 600, fontSize: "0.8125rem" }}>
            {filter.label}
          </div>

          {filter.clauses.length > 1 && (
            <select
              className="it-input"
              aria-label="Filter clause"
              value={clause}
              onChange={(e) => {
                const next = e.target.value as Clause
                setClause(next)
                if (next === "between" && !Array.isArray(value)) {
                  setValue(["", ""])
                } else if ((next === "in" || next === "not_in") && !Array.isArray(value)) {
                  setValue(value ? [String(value)] : [])
                }
              }}
            >
              {filter.clauses.map((c) => (
                <option key={c} value={c}>
                  {table.t(`clause_${c}`)}
                </option>
              ))}
            </select>
          )}

          {!isNullary && filter.type === "boolean" && (
            <div style={{ display: "flex", gap: "0.375rem" }}>
              {[
                { val: "true", label: table.t("true_label") },
                { val: "false", label: table.t("false_label") },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`it-btn it-btn-sm ${String(value) === opt.val ? "it-btn-primary" : ""}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setValue(opt.val)
                    table.setFilter(filter.attribute, clause, opt.val)
                    onClose()
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {!isNullary && filter.type === "set" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              {options.length > 6 && (
                <input
                  type="search"
                  className="it-input"
                  placeholder="Filter options..."
                  value={optionSearch}
                  onChange={(e) => setOptionSearch(e.target.value)}
                />
              )}
              {loadingOptions ? (
                <div style={{ fontSize: "0.75rem", color: "var(--color-it-muted-foreground)" }}>
                  {table.t("loading")}
                </div>
              ) : (
                <div
                  style={{
                    maxHeight: "12rem",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.25rem",
                  }}
                >
                  {options
                    .filter(
                      (o) =>
                        !optionSearch ||
                        o.label.toLowerCase().includes(optionSearch.toLowerCase()),
                    )
                    .map((opt) => {
                      const isMulti = filter.multiple !== false && (clause === "in" || clause === "not_in")
                      const selectedArr = Array.isArray(value)
                        ? value.map(String)
                        : value
                          ? [String(value)]
                          : []
                      const checked = selectedArr.includes(opt.value)
                      return (
                        <label
                          key={opt.value}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            fontSize: "0.8125rem",
                            cursor: "pointer",
                            padding: "0.1875rem 0.25rem",
                          }}
                        >
                          <input
                            type={isMulti ? "checkbox" : "radio"}
                            checked={checked}
                            onChange={() => {
                              if (isMulti) {
                                const next = checked
                                  ? selectedArr.filter((v) => v !== opt.value)
                                  : [...selectedArr, opt.value]
                                setValue(next)
                              } else {
                                setValue(opt.value)
                              }
                            }}
                          />
                          <span>{opt.label}</span>
                        </label>
                      )
                    })}
                </div>
              )}
            </div>
          )}

          {!isNullary && filter.type === "date" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              {filter.presets && filter.presets.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                  {filter.presets.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      className="it-btn it-btn-sm"
                      onClick={() => {
                        table.setFilter(filter.attribute, preset.clause, preset.value)
                        onClose()
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
              {isBetween ? (
                <div style={{ display: "flex", gap: "0.375rem" }}>
                  <input
                    type={filter.includeTime ? "datetime-local" : "date"}
                    className="it-input"
                    style={{ flex: 1 }}
                    value={Array.isArray(value) ? String(value[0] ?? "") : ""}
                    onChange={(e) => {
                      const arr = Array.isArray(value) ? [...value] : ["", ""]
                      arr[0] = e.target.value
                      setValue(arr)
                    }}
                  />
                  <input
                    type={filter.includeTime ? "datetime-local" : "date"}
                    className="it-input"
                    style={{ flex: 1 }}
                    value={Array.isArray(value) ? String(value[1] ?? "") : ""}
                    onChange={(e) => {
                      const arr = Array.isArray(value) ? [...value] : ["", ""]
                      arr[1] = e.target.value
                      setValue(arr)
                    }}
                  />
                </div>
              ) : (
                <input
                  type={filter.includeTime ? "datetime-local" : "date"}
                  className="it-input"
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => setValue(e.target.value)}
                />
              )}
            </div>
          )}

          {!isNullary && filter.type === "numeric" && (
            isBetween ? (
              <div style={{ display: "flex", gap: "0.375rem" }}>
                <input
                  type="number"
                  className="it-input"
                  placeholder="Min"
                  style={{ flex: 1 }}
                  value={Array.isArray(value) ? String(value[0] ?? "") : ""}
                  onChange={(e) => {
                    const arr = Array.isArray(value) ? [...value] : ["", ""]
                    arr[0] = e.target.value
                    setValue(arr)
                  }}
                />
                <input
                  type="number"
                  className="it-input"
                  placeholder="Max"
                  style={{ flex: 1 }}
                  value={Array.isArray(value) ? String(value[1] ?? "") : ""}
                  onChange={(e) => {
                    const arr = Array.isArray(value) ? [...value] : ["", ""]
                    arr[1] = e.target.value
                    setValue(arr)
                  }}
                />
              </div>
            ) : (
              <input
                type="number"
                className="it-input"
                value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApply()
                }}
              />
            )
          )}

          {!isNullary &&
            filter.type !== "boolean" &&
            filter.type !== "set" &&
            filter.type !== "date" &&
            filter.type !== "numeric" && (
              <input
                type="text"
                className="it-input"
                value={typeof value === "string" ? value : ""}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApply()
                }}
              />
            )}

          {filter.type !== "boolean" && (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.375rem", marginTop: "0.25rem" }}>
              <button type="button" className="it-btn it-btn-sm" onClick={onClose}>
                {table.t("cancel")}
              </button>
              <button
                type="button"
                className="it-btn it-btn-primary it-btn-sm"
                onClick={handleApply}
              >
                {table.t("apply")}
              </button>
            </div>
          )}
        </div>
      )}
    </Popover>
  )
}
