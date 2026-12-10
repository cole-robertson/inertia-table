import { definePrimitive } from "@ui-sdk/core"
import { createParts } from "@ui-sdk/react/primitive"
import { useRef, type ReactNode } from "react"
import type {
  Clause,
  SortEntry,
  UseTableInstanceReturn,
} from "inertia-table-react/headless"

export type SortDirection = SortEntry["direction"]

export interface AgentActionEvent {
  action: string
  args: unknown[]
}

export interface TableDescription {
  label: string
  propName: string
  search: string
  sorts: { attribute: string; direction: SortDirection }[]
  activeFilters: { attribute: string; clause: Clause; value: unknown }[]
  visibleColumns: string[]
  columns: {
    attribute: string
    header: string
    type: string
    sortable: boolean
    searchable: boolean
    toggleable: boolean
    editable: boolean
  }[]
  filters: {
    attribute: string
    label: string
    type: string
    clauses: Clause[]
    options?: { value: string; label: string }[]
    lazyOptions?: boolean
    searchKey?: string | null
  }[]
  actions: {
    key: string
    label: string
    asRowAction: boolean
    asBulkAction: boolean
    requiresConfirm: boolean
    fields: string[]
  }[]
  exports: { key: string; label: string; selectedOnly: boolean }[]
  views: { id: string | number; name: string; isDefault?: boolean }[]
  pagination: {
    page: number
    perPage: number
    lastPage: number | null
    total: number | null
    rowCount: number
  }
  selection: {
    selectable: boolean
    selectedCount: number
    allSelected: boolean
    selectedKeys: string[]
  }
}

interface InertiaTablePrimitiveOptions {
  label?: string
  getInstance: () => UseTableInstanceReturn<Record<string, unknown>>
  onAgentAction?: (event: AgentActionEvent) => void
}

interface InertiaTablePrimitiveState {
  lastAction: string | null
}

function readAttr(item: unknown, attr: string): unknown {
  if (!item || typeof item !== "object") return undefined
  const rec = item as Record<string, unknown>
  if (attr in rec) return rec[attr]
  let cur: unknown = rec
  for (const seg of attr.split(".")) {
    if (cur && typeof cur === "object" && seg in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[seg]
    } else {
      return undefined
    }
  }
  return cur
}

/**
 * `@ui-sdk/core` primitive that bridges an `inertia-table-react/headless`
 * instance to `@ui-sdk/core/agent` and WebMCP hosts.
 *
 * Agents inspect the table via `describe()` / `readRows()` and drive it via
 * semantic actions (`search`, `setFilter`, `sort`, `selectRow`, `runAction`,
 * `runExport`, `goToPage`, `applyView`, `commitEdit`, etc.) without relying on
 * fragile DOM selectors — while respecting `createAgent({ allow })` guardrails
 * and backend `rowMeta` / signed endpoint authorization.
 */
export const inertiaTablePrimitive = definePrimitive({
  name: "inertia-table",
  options: {
    label: "string",
    getInstance: "callback",
    onAgentAction: "callback",
  },
  state: (_options: InertiaTablePrimitiveOptions): InertiaTablePrimitiveState => ({
    lastAction: null,
  }),
  api: (context) => {
    const inst = () => context.options().getInstance()
    const notify = (action: string, ...args: unknown[]) => {
      context.store.set({ lastAction: action })
      context.options().onAgentAction?.({ action, args })
    }

    return {
      describe: (): TableDescription => {
        const i = inst()
        const { resource, table, actions, selection, views } = i
        return {
          label: context.options().label ?? resource.propName ?? "Table",
          propName: resource.propName ?? resource.name ?? "table",
          search: table.search,
          sorts: table.sort,
          activeFilters: table.activeFilters,
          visibleColumns: table.visibleColumns.map((c) => c.attribute),
          columns: resource.columns.map((c) => ({
            attribute: c.attribute,
            header: c.header,
            type: c.type,
            sortable: c.sortable,
            searchable: c.searchable,
            toggleable: c.toggleable,
            editable: Boolean(c.editable),
          })),
          filters: resource.filters.map((f) => ({
            attribute: f.attribute,
            label: f.label,
            type: f.type,
            clauses: f.clauses,
            options: table.filterOptions[f.attribute] ?? f.options,
            lazyOptions: f.lazyOptions,
            searchKey: f.searchKey,
          })),
          actions: resource.actions.map((a) => ({
            key: a.key,
            label: a.label,
            asRowAction: a.asRowAction,
            asBulkAction: a.asBulkAction,
            requiresConfirm: Boolean(a.confirm || (a.fields && a.fields.length > 0)),
            fields: (a.fields ?? []).map((f) => f.name),
          })),
          exports: actions.exports.map((e) => ({
            key: e.key,
            label: e.label,
            selectedOnly: Boolean(e.selectedOnly),
          })),
          views: views.items.map((v) => ({
            id: v.id,
            name: v.name,
            isDefault: v.isDefault,
          })),
          pagination: {
            page: resource.results.currentPage ?? table.page,
            perPage: table.perPage,
            lastPage: resource.results.lastPage ?? null,
            total: resource.results.total ?? null,
            rowCount: table.rows.length,
          },
          selection: {
            selectable: resource.selectable,
            selectedCount: selection.selectedCount,
            allSelected: selection.allSelected,
            selectedKeys: selection.selectedKeys,
          },
        }
      },

      readRows: (): Array<Record<string, unknown>> => {
        const i = inst()
        const cols = i.table.visibleColumns.filter((c) => c.type !== "action")
        return i.table.rows.map((row) => {
          const out: Record<string, unknown> = {
            __key: i.table.getRowKey(row),
          }
          for (const col of cols) {
            out[col.attribute] = readAttr(row, col.attribute)
          }
          return out
        })
      },

      search: (query: string) => {
        notify("search", query)
        inst().table.setSearch(String(query ?? ""))
        return true
      },

      clearSearch: () => {
        notify("clearSearch")
        inst().table.clearSearch()
        return true
      },

      sort: (attribute: string, direction?: SortDirection | null) => {
        const i = inst()
        notify("sort", attribute, direction)
        if (direction === undefined) {
          i.table.toggleSort(attribute, false)
        } else {
          i.table.setSort(attribute, direction, false)
        }
        return true
      },

      setFilter: (attribute: string, clause: Clause, value?: unknown) => {
        notify("setFilter", attribute, clause, value)
        inst().table.setFilter(attribute, clause, value ?? null)
        return true
      },

      removeFilter: (attribute: string) => {
        notify("removeFilter", attribute)
        inst().table.removeFilter(attribute)
        return true
      },

      resetFilters: () => {
        notify("resetFilters")
        inst().table.resetFilters()
        return true
      },

      toggleColumn: (attribute: string) => {
        notify("toggleColumn", attribute)
        inst().table.toggleColumn(attribute)
        return true
      },

      showAllColumns: () => {
        notify("showAllColumns")
        inst().table.showAllColumns()
        return true
      },

      resetLayout: () => {
        notify("resetLayout")
        inst().table.resetLayout()
        return true
      },

      selectRow: (key: string) => {
        notify("selectRow", key)
        inst().selection.toggleRow(String(key))
        return true
      },

      selectPage: () => {
        notify("selectPage")
        inst().selection.togglePage()
        return true
      },

      selectAll: () => {
        notify("selectAll")
        inst().selection.selectAll()
        return true
      },

      clearSelection: () => {
        notify("clearSelection")
        inst().selection.clear()
        return true
      },

      goToPage: (page: number) => {
        notify("goToPage", page)
        inst().table.goToPage(Number(page))
        return true
      },

      setPerPage: (perPage: number) => {
        notify("setPerPage", perPage)
        inst().table.setPerPage(Number(perPage))
        return true
      },

      toggleExpand: (rowKey: string) => {
        notify("toggleExpand", rowKey)
        inst().expansion.toggleExpand(String(rowKey))
        return true
      },

      runAction: async (
        actionKey: string,
        rowKey?: string,
        formData?: Record<string, unknown>,
      ) => {
        const i = inst()
        const act = i.resource.actions.find((a) => a.key === actionKey)
        if (!act) return { ok: false, error: `Unknown action: ${actionKey}` }
        notify("runAction", actionKey, rowKey, formData)
        const row =
          rowKey !== undefined
            ? i.table.rows.find((r) => i.table.getRowKey(r) === String(rowKey))
            : undefined
        if (act.confirm || (act.fields && act.fields.length > 0)) {
          if (formData) {
            await i.actions.runAction(act, { row, formData, skipConfirm: true })
            return { ok: true }
          }
          await i.actions.runAction(act, { row })
          return { ok: true, pendingConfirm: true }
        }
        await i.actions.runAction(act, { row, formData })
        return { ok: true }
      },

      runExport: async (exportKey: string) => {
        const i = inst()
        const exp = i.actions.exports.find((e) => e.key === exportKey)
        if (!exp) return { ok: false, error: `Unknown export: ${exportKey}` }
        notify("runExport", exportKey)
        await i.actions.runExport(exp)
        return { ok: true }
      },

      applyView: (viewNameOrId: string) => {
        const i = inst()
        const match = i.views.items.find(
          (v) =>
            String(v.id) === String(viewNameOrId) ||
            v.name.toLowerCase() === String(viewNameOrId).toLowerCase(),
        )
        if (!match) return false
        notify("applyView", viewNameOrId)
        i.views.applyView(match)
        return true
      },

      commitEdit: async (rowKey: string, attribute: string, value: unknown) => {
        notify("commitEdit", rowKey, attribute, value)
        return inst().editing.saveEdit(String(rowKey), attribute, value)
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      role: "region",
      keys: { none: "Table controls manage their own keyboard navigation." },
      attrs: () => ({}),
    }),
  }),
  agent: {
    actions: [
      "describe",
      "readRows",
      "search",
      "clearSearch",
      "sort",
      "setFilter",
      "removeFilter",
      "resetFilters",
      "toggleColumn",
      "showAllColumns",
      "resetLayout",
      "selectRow",
      "selectPage",
      "selectAll",
      "clearSelection",
      "goToPage",
      "setPerPage",
      "toggleExpand",
      "runAction",
      "runExport",
      "applyView",
      "commitEdit",
    ],
  },
})

const Parts = createParts(inertiaTablePrimitive, {
  root: "div",
})

export interface InertiaTableAgentBridgeProps<T = Record<string, unknown>> {
  instance: UseTableInstanceReturn<T>
  label?: string
  className?: string
  dir?: "ltr" | "rtl"
  onAgentAction?: (event: AgentActionEvent) => void
  children: ReactNode
}

/**
 * Mounts the `@ui-sdk/core` `inertia-table` agent/WebMCP primitive around any
 * table UI driven by `useTableInstance`.
 */
export function InertiaTableAgentBridge<T = Record<string, unknown>>({
  instance,
  label,
  className,
  dir,
  onAgentAction,
  children,
}: InertiaTableAgentBridgeProps<T>) {
  const instRef = useRef(instance)
  instRef.current = instance

  const resolvedLabel = label ?? instance.resource.propName ?? "Table"

  return (
    <Parts.Root
      label={resolvedLabel}
      aria-label={resolvedLabel}
      dir={dir}
      className={className}
      getInstance={() =>
        instRef.current as unknown as UseTableInstanceReturn<Record<string, unknown>>
      }
      onAgentAction={onAgentAction}
    >
      {children}
    </Parts.Root>
  )
}
