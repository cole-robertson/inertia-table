import { router } from "@inertiajs/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { getModalVisitor } from "../core/modal"
import { buildTableUrl } from "../core/query-string"
import { parseSearchSyntax } from "../core/search-syntax"
import {
  INITIAL_SELECTION,
  computeSelectedCount,
  isRowSelected,
  selectAllRows,
  toSelectionPayload,
  togglePageSelection,
  toggleRowSelection,
  type SelectionPayload,
  type SelectionState,
} from "../core/selection"
import { computeStickyLayout, type StickyLayout } from "../core/sticky"
import {
  clearRememberedState,
  loadRememberedState,
  saveRememberedState,
} from "../core/storage"
import { translate, type TranslationsMap } from "../core/translations"
import type {
  ActiveFilter,
  Clause,
  RowUrl,
  SavedViewItem,
  SelectOption,
  SortEntry,
  TableAction,
  TableColumn,
  TableExport,
  TableResource,
  TableRowMeta,
  TableState,
} from "../core/types"

export interface UseTableOptions<T = Record<string, unknown>> {
  /** Override base URL (defaults to `window.location.href` or `resource.results.path`) */
  baseUrl?: string
  /** Local translation overrides */
  translations?: TranslationsMap
  /** Search debounce in milliseconds (default 250) */
  searchDebounceMs?: number
  /** Custom Inertia navigate hook (useful for tests or custom routers) */
  navigate?: (
    url: string,
    options: {
      only?: string[]
      preserveScroll?: boolean
      preserveState?: boolean
      replace?: boolean
      onFinish?: () => void
    },
  ) => void
  /** Custom fetch implementation (useful for tests or custom CSRF headers) */
  fetcher?: typeof fetch
  /** Called on frontend-only actions or before any action executes; return false to cancel */
  onAction?: (
    action: TableAction,
    context: {
      selection: SelectionPayload
      row?: T
      formData?: Record<string, unknown>
    },
  ) => boolean | void | Promise<boolean | void>
  /** Called after an action succeeds */
  onActionSuccess?: (action: TableAction, response: unknown) => void
  /** Called after an action fails */
  onActionError?: (action: TableAction, error: unknown) => void
  /** Called after an inline edit succeeds */
  onEditSuccess?: (rowKey: string, attribute: string, value: unknown) => void
}

export interface ExpandedRowState {
  data: unknown
  loading: boolean
  error: string | null
  retry: () => void
}

export interface TableControls<T = Record<string, unknown>> {
  rows: T[]
  getRowKey: (item: T) => string
  getRowMeta: (item: T) => TableRowMeta | undefined
  search: string
  setSearch: (value: string) => void
  clearSearch: () => void
  parsedSearch: ReturnType<typeof parseSearchSyntax>
  sort: SortEntry[]
  toggleSort: (attribute: string, additive?: boolean) => void
  setSort: (attribute: string, direction: "asc" | "desc" | null, additive?: boolean) => void
  getSortDirection: (attribute: string) => "asc" | "desc" | null
  getSortIndex: (attribute: string) => number | null
  filters: TableResource<T>["filters"]
  activeFilters: ActiveFilter[]
  setFilter: (attribute: string, clause: Clause, value: unknown) => void
  removeFilter: (attribute: string) => void
  resetFilters: () => void
  columns: TableColumn[]
  orderedColumns: TableColumn[]
  visibleColumns: TableColumn[]
  toggleColumn: (attribute: string) => void
  showAllColumns: () => void
  reorderColumns: (fromAttribute: string, toAttribute: string) => void
  columnWidths: Record<string, number>
  setColumnWidth: (attribute: string, width: number) => void
  resetColumnWidths: () => void
  resetLayout: () => void
  page: number
  perPage: number
  goToPage: (page: number) => void
  goToCursor: (cursor: string | null) => void
  setPerPage: (perPage: number) => void
  loadMore: () => void
  hasMorePages: boolean
  isNavigating: boolean
  isLoadingMore: boolean
  isDirty: boolean
  isDefaultEmpty: boolean
  resetAll: () => void
  reload: () => void
  filterOptions: Record<string, SelectOption[]>
  loadingFilterOptions: Record<string, boolean>
  loadFilterOptions: (attribute: string) => Promise<void>
  announcement: string
  t: (key: string, params?: Record<string, string | number>) => string
}

export interface ActionsControls<T = Record<string, unknown>> {
  rowActions: TableAction[]
  bulkActions: TableAction[]
  exports: TableExport[]
  confirmingAction: {
    action: TableAction
    rowKey?: string
    row?: T
  } | null
  openConfirm: (action: TableAction, row?: T) => void
  closeConfirm: () => void
  submitConfirmed: (formData?: Record<string, unknown>) => Promise<void>
  runAction: (
    action: TableAction,
    opts?: { row?: T; formData?: Record<string, unknown>; skipConfirm?: boolean },
  ) => Promise<void>
  openRowUrl: (url: RowUrl) => void
  prefetchUrl: (url: RowUrl) => void
  runExport: (exp: TableExport) => Promise<void>
  downloadExportUrl: (exp: TableExport) => string | null
  isPerformingAction: boolean
  actionErrors: Record<string, string>
}

export interface ViewsControls {
  enabled: boolean
  items: SavedViewItem[]
  activeView: SavedViewItem | null
  applyView: (view: SavedViewItem) => void
  saveView: (name: string, isDefault?: boolean) => Promise<void>
  updateView: (
    id: string | number,
    patch: { name?: string; isDefault?: boolean },
  ) => Promise<void>
  deleteView: (id: string | number) => Promise<void>
  isSavingView: boolean
}

export interface EditingControls {
  activeCell: { rowKey: string; attribute: string } | null
  startEdit: (rowKey: string, attribute: string) => void
  cancelEdit: () => void
  saveEdit: (
    rowKey: string,
    attribute: string,
    value: unknown,
  ) => Promise<boolean>
  isSaving: (rowKey: string, attribute: string) => boolean
  getError: (rowKey: string, attribute: string) => string | null
  clearError: (rowKey: string, attribute: string) => void
}

export interface ExpansionControls {
  enabled: boolean
  expandedKeys: string[]
  isExpanded: (rowKey: string) => boolean
  toggleExpand: (rowKey: string) => void
  expandAll: () => void
  collapseAll: () => void
  getExpandedState: (rowKey: string) => ExpandedRowState
}

export interface SelectionControls {
  allSelected: boolean
  selectedKeys: string[]
  excludedKeys: string[]
  selectedCount: number
  isRowSelected: (key: string) => boolean
  isRowSelectable: (key: string) => boolean
  isPageSelected: boolean
  isPageIndeterminate: boolean
  toggleRow: (key: string) => void
  togglePage: () => void
  selectAll: () => void
  clear: () => void
  payload: () => SelectionPayload
}

export interface StickyControls extends StickyLayout {
  stickyColumns: string[]
  selectColumnWidth: number
  expandColumnWidth: number
  toggleStickyColumn: (attribute: string) => void
  registerColumnWidth: (attribute: string, width: number) => void
}

export interface UseTableInstanceReturn<T = Record<string, unknown>> {
  resource: TableResource<T>
  table: TableControls<T>
  actions: ActionsControls<T>
  views: ViewsControls
  editing: EditingControls
  expansion: ExpansionControls
  selection: SelectionControls
  sticky: StickyControls
  tableContainerRef: React.RefObject<HTMLDivElement | null>
}

function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null
  const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
  if (meta?.content) return meta.content
  const cookieMatch = /(?:^|;\s*)XSRF-TOKEN=([^;]+)/.exec(document.cookie)
  return cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1]) : null
}

function readRowValue(item: unknown, path: string): unknown {
  if (!item || typeof item !== "object") return undefined
  const record = item as Record<string, unknown>
  if (path in record) return record[path]
  const parts = path.split(".")
  let cur: unknown = record
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return cur
}

export function useTableInstance<T = Record<string, unknown>>(
  resource: TableResource<T>,
  options: UseTableOptions<T> = {},
): UseTableInstanceReturn<T> {
  const tableContainerRef = useRef<HTMLDivElement | null>(null)
  const searchDebounceMs = options.searchDebounceMs ?? 250
  const fetcher = options.fetcher ?? (typeof fetch !== "undefined" ? fetch : undefined)

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(key, params, options.translations),
    [options.translations],
  )

  const getRowKey = useCallback(
    (item: T): string => {
      const val = readRowValue(item, resource.primaryKey)
      return val !== undefined && val !== null ? String(val) : ""
    },
    [resource.primaryKey],
  )

  const getRowMeta = useCallback(
    (item: T): TableRowMeta | undefined => {
      const key = getRowKey(item)
      return resource.rowMeta[key]
    },
    [getRowKey, resource.rowMeta],
  )

  // Local reactive UI state synced from server resource
  const [searchInput, setSearchInput] = useState(resource.state.search)
  const [isNavigating, setIsNavigating] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [announcement, setAnnouncement] = useState("")

  // Infinite scroll rows accumulation
  const [accumulatedRows, setAccumulatedRows] = useState<T[]>(resource.results.data)
  const isAppendingRef = useRef(false)
  const prevStateSignatureRef = useRef<string>("")

  const stateSignature = JSON.stringify({
    search: resource.state.search,
    sort: resource.state.sort,
    filters: resource.state.filters,
    perPage: resource.state.perPage,
  })

  useEffect(() => {
    setSearchInput(resource.state.search)
  }, [resource.state.search])

  useEffect(() => {
    if (
      resource.infiniteScroll &&
      isAppendingRef.current &&
      prevStateSignatureRef.current === stateSignature
    ) {
      setAccumulatedRows((prev) => {
        const seen = new Set(prev.map(getRowKey))
        const next = [...prev]
        for (const row of resource.results.data) {
          const key = getRowKey(row)
          if (!seen.has(key)) {
            seen.add(key)
            next.push(row)
          }
        }
        return next
      })
      isAppendingRef.current = false
      setIsLoadingMore(false)
    } else {
      setAccumulatedRows(resource.results.data)
      isAppendingRef.current = false
      setIsLoadingMore(false)
    }
    prevStateSignatureRef.current = stateSignature
  }, [resource.results.data, resource.infiniteScroll, stateSignature, getRowKey])

  // Column widths & sticky pins (optionally persisted via rememberStateKey)
  const remembered = useMemo(
    () =>
      resource.rememberStateKey
        ? loadRememberedState(resource.rememberStateKey)
        : null,
    [resource.rememberStateKey],
  )

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(
    () => ({
      ...(remembered?.columnWidths ?? {}),
      ...(resource.state.columnWidths ?? {}),
    }),
  )

  const [measuredWidths, setMeasuredWidths] = useState<Record<string, number>>({})
  const [leadingWidths, setLeadingWidths] = useState<{ select: number; expand: number }>({
    select: 40,
    expand: 36,
  })

  const [stickyColumns, setStickyColumns] = useState<string[]>(() => {
    if (remembered?.stickyColumns) return remembered.stickyColumns
    if (resource.state.stickyColumns) return resource.state.stickyColumns
    return resource.columns.filter((c) => c.sticky).map((c) => c.attribute)
  })

  // Column ordering (syncs with server state.columns, falls back to resource.columns)
  const [columnOrder, setColumnOrder] = useState<string[]>(() => {
    if (remembered?.columns && remembered.columns.length > 0) {
      return remembered.columns
    }
    return resource.columns.map((c) => c.attribute)
  })

  useEffect(() => {
    // Keep any newly added columns from server in order
    setColumnOrder((prev) => {
      const serverAttrs = resource.columns.map((c) => c.attribute)
      const serverSet = new Set(serverAttrs)
      const kept = prev.filter((a) => serverSet.has(a))
      const missing = serverAttrs.filter((a) => !kept.includes(a))
      return [...kept, ...missing]
    })
  }, [resource.columns])

  const persistLayout = useCallback(
    (patch: {
      columns?: string[]
      columnWidths?: Record<string, number>
      stickyColumns?: string[]
    }) => {
      if (!resource.rememberStateKey) return
      const existing = loadRememberedState(resource.rememberStateKey) ?? {}
      saveRememberedState(resource.rememberStateKey, { ...existing, ...patch })
    },
    [resource.rememberStateKey],
  )

  // Ordered and visible columns
  const columnMap = useMemo(
    () => new Map(resource.columns.map((c) => [c.attribute, c])),
    [resource.columns],
  )

  const orderedColumns = useMemo(() => {
    const out: TableColumn[] = []
    for (const attr of columnOrder) {
      const col = columnMap.get(attr)
      if (col) out.push(col)
    }
    return out
  }, [columnOrder, columnMap])

  const visibleSet = useMemo(() => {
    if (resource.state.columns && resource.state.columns.length > 0) {
      return new Set(resource.state.columns)
    }
    return new Set(
      resource.columns.filter((c) => c.visible).map((c) => c.attribute),
    )
  }, [resource.state.columns, resource.columns])

  const visibleColumns = useMemo(
    () =>
      orderedColumns.filter(
        (c) => !c.toggleable || visibleSet.has(c.attribute),
      ),
    [orderedColumns, visibleSet],
  )

  // Sticky layout calculation using measured DOM widths (zero overlap)
  const leadingStickyOffset = useMemo(() => {
    let offset = 0
    if (resource.selectable) offset += leadingWidths.select
    if (resource.expandable) offset += leadingWidths.expand
    return offset
  }, [resource.selectable, resource.expandable, leadingWidths])

  const stickyLayout = useMemo(
    () =>
      computeStickyLayout(
        visibleColumns,
        new Set(stickyColumns),
        { ...measuredWidths, ...columnWidths },
        leadingStickyOffset,
      ),
    [visibleColumns, stickyColumns, measuredWidths, columnWidths, leadingStickyOffset],
  )

  const registerColumnWidth = useCallback((attribute: string, width: number) => {
    const rounded = Math.round(width)
    if (attribute === "__select__") {
      setLeadingWidths((prev) =>
        prev.select === rounded ? prev : { ...prev, select: rounded },
      )
      return
    }
    if (attribute === "__expand__") {
      setLeadingWidths((prev) =>
        prev.expand === rounded ? prev : { ...prev, expand: rounded },
      )
      return
    }
    setMeasuredWidths((prev) =>
      prev[attribute] === rounded ? prev : { ...prev, [attribute]: rounded },
    )
  }, [])

  const toggleStickyColumn = useCallback(
    (attribute: string) => {
      setStickyColumns((prev) => {
        const next = prev.includes(attribute)
          ? prev.filter((a) => a !== attribute)
          : [...prev, attribute]
        persistLayout({ stickyColumns: next })
        return next
      })
    },
    [persistLayout],
  )

  // Core navigation helper via Inertia partial reloads
  const getCurrentUrl = useCallback(() => {
    if (options.baseUrl) return options.baseUrl
    if (typeof window !== "undefined") {
      return `${window.location.pathname}${window.location.search}`
    }
    return resource.results.path ?? "/"
  }, [options.baseUrl, resource.results.path])

  const computeOnlyProps = useCallback((): string[] | undefined => {
    const reloadProps = resource.reloadProps ?? []
    if (reloadProps.includes("*")) return undefined
    const propName = resource.propName
    if (!propName) return undefined
    return Array.from(new Set([propName, ...reloadProps]))
  }, [resource.propName, resource.reloadProps])

  const scrollAfterNavigate = useCallback(
    (isPageChange: boolean) => {
      if (!isPageChange || typeof window === "undefined") return
      if (resource.scrollPositionAfterPageChange === "topOfPage") {
        window.scrollTo({ top: 0, behavior: "smooth" })
      } else if (resource.scrollPositionAfterPageChange === "topOfTable") {
        tableContainerRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }
    },
    [resource.scrollPositionAfterPageChange],
  )

  const navigateWithState = useCallback(
    (
      nextState: TableState,
      opts: { isPageChange?: boolean; replace?: boolean; append?: boolean } = {},
    ) => {
      const url = buildTableUrl(
        getCurrentUrl(),
        resource.name,
        nextState,
        resource.defaults,
      )
      const only = computeOnlyProps()
      const preserveScroll =
        opts.append || resource.scrollPositionAfterPageChange === "preserve"

      if (opts.append) {
        isAppendingRef.current = true
        setIsLoadingMore(true)
      } else {
        setIsNavigating(true)
      }

      const onFinish = () => {
        setIsNavigating(false)
        setIsLoadingMore(false)
        scrollAfterNavigate(Boolean(opts.isPageChange))
      }

      const visitOpts = {
        only,
        preserveScroll,
        preserveState: true,
        replace: opts.replace ?? false,
        onFinish,
      }

      if (options.navigate) {
        options.navigate(url, visitOpts)
      } else {
        router.get(url, {}, visitOpts)
      }
    },
    [
      getCurrentUrl,
      resource.name,
      resource.defaults,
      resource.scrollPositionAfterPageChange,
      computeOnlyProps,
      options.navigate,
      scrollAfterNavigate,
    ],
  )

  // Search with debounce
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const setSearch = useCallback(
    (value: string) => {
      setSearchInput(value)
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
      searchTimerRef.current = setTimeout(() => {
        navigateWithState(
          { ...resource.state, search: value, page: 1, cursor: null },
          { replace: true },
        )
      }, searchDebounceMs)
    },
    [navigateWithState, resource.state, searchDebounceMs],
  )

  const clearSearch = useCallback(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    setSearchInput("")
    navigateWithState(
      { ...resource.state, search: "", page: 1, cursor: null },
      { replace: true },
    )
  }, [navigateWithState, resource.state])

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    }
  }, [])

  const parsedSearch = useMemo(
    () => parseSearchSyntax(searchInput, resource.searchSyntax?.keys ?? []),
    [searchInput, resource.searchSyntax?.keys],
  )

  // Sorting (single + multi-column)
  const toggleSort = useCallback(
    (attribute: string, additive = false) => {
      const current = resource.state.sort
      const existingIdx = current.findIndex((s) => s.attribute === attribute)
      let next: SortEntry[]

      if (resource.multiSort && additive) {
        if (existingIdx === -1) {
          next = [...current, { attribute, direction: "asc" }]
        } else if (current[existingIdx]!.direction === "asc") {
          next = current.map((s, i) =>
            i === existingIdx ? { ...s, direction: "desc" } : s,
          )
        } else {
          next = current.filter((_, i) => i !== existingIdx)
        }
      } else {
        if (existingIdx === -1) {
          next = [{ attribute, direction: "asc" }]
        } else if (current[existingIdx]!.direction === "asc") {
          next = [{ attribute, direction: "desc" }]
        } else {
          next = []
        }
      }

      setAnnouncement(`Sorted by ${attribute}`)
      navigateWithState({ ...resource.state, sort: next, page: 1, cursor: null })
    },
    [resource.state, resource.multiSort, navigateWithState],
  )

  const setSort = useCallback(
    (attribute: string, direction: "asc" | "desc" | null, additive = false) => {
      const current = resource.state.sort
      let next: SortEntry[]
      if (direction === null) {
        next = current.filter((s) => s.attribute !== attribute)
      } else if (resource.multiSort && additive) {
        const exists = current.some((s) => s.attribute === attribute)
        next = exists
          ? current.map((s) => (s.attribute === attribute ? { attribute, direction } : s))
          : [...current, { attribute, direction }]
      } else {
        next = [{ attribute, direction }]
      }
      setAnnouncement(`Sorted by ${attribute}`)
      navigateWithState({ ...resource.state, sort: next, page: 1, cursor: null })
    },
    [resource.state, resource.multiSort, navigateWithState],
  )

  const getSortDirection = useCallback(
    (attribute: string): "asc" | "desc" | null =>
      resource.state.sort.find((s) => s.attribute === attribute)?.direction ??
      null,
    [resource.state.sort],
  )

  const getSortIndex = useCallback(
    (attribute: string): number | null => {
      if (resource.state.sort.length <= 1) return null
      const idx = resource.state.sort.findIndex((s) => s.attribute === attribute)
      return idx === -1 ? null : idx + 1
    },
    [resource.state.sort],
  )

  // Filtering + lazy options
  const setFilter = useCallback(
    (attribute: string, clause: Clause, value: unknown) => {
      const others = resource.state.filters.filter(
        (f) => f.attribute !== attribute,
      )
      const isEmptyValue =
        clause !== "is_set" &&
        clause !== "is_not_set" &&
        (value === null ||
          value === undefined ||
          value === "" ||
          (Array.isArray(value) && value.length === 0))

      const nextFilters = isEmptyValue
        ? others
        : [...others, { attribute, clause, value }]

      navigateWithState({
        ...resource.state,
        filters: nextFilters,
        page: 1,
        cursor: null,
      })
    },
    [resource.state, navigateWithState],
  )

  const removeFilter = useCallback(
    (attribute: string) => {
      const nextFilters = resource.state.filters.filter(
        (f) => f.attribute !== attribute,
      )
      navigateWithState({
        ...resource.state,
        filters: nextFilters,
        page: 1,
        cursor: null,
      })
    },
    [resource.state, navigateWithState],
  )

  const resetFilters = useCallback(() => {
    navigateWithState({
      ...resource.state,
      filters: [],
      page: 1,
      cursor: null,
    })
  }, [resource.state, navigateWithState])

  const [filterOptions, setFilterOptions] = useState<
    Record<string, SelectOption[]>
  >(() => {
    const initial: Record<string, SelectOption[]> = {}
    for (const f of resource.filters) {
      if (f.options) initial[f.attribute] = f.options
    }
    return initial
  })

  const [loadingFilterOptions, setLoadingFilterOptions] = useState<
    Record<string, boolean>
  >({})

  useEffect(() => {
    setFilterOptions((prev) => {
      const merged = { ...prev }
      for (const f of resource.filters) {
        if (f.options && f.options.length > 0) {
          merged[f.attribute] = f.options
        }
      }
      return merged
    })
  }, [resource.filters])

  const loadFilterOptions = useCallback(
    async (attribute: string) => {
      const endpoint = resource.endpoints.filterOptions
      if (!endpoint || !fetcher) return
      if (loadingFilterOptions[attribute]) return

      setLoadingFilterOptions((prev) => ({ ...prev, [attribute]: true }))
      try {
        const sep = endpoint.includes("?") ? "&" : "?"
        const res = await fetcher(
          `${endpoint}${sep}attribute=${encodeURIComponent(attribute)}`,
          {
            headers: { Accept: "application/json" },
            credentials: "same-origin",
          },
        )
        if (res.ok) {
          const body = (await res.json()) as { options?: SelectOption[] }
          setFilterOptions((prev) => ({
            ...prev,
            [attribute]: body.options ?? [],
          }))
        }
      } finally {
        setLoadingFilterOptions((prev) => ({ ...prev, [attribute]: false }))
      }
    },
    [resource.endpoints.filterOptions, fetcher, loadingFilterOptions],
  )

  // Column toggle, reorder, resize
  const toggleColumn = useCallback(
    (attribute: string) => {
      const currentVisible = visibleColumns.map((c) => c.attribute)
      const isCurrentlyVisible = currentVisible.includes(attribute)
      let nextVisible: string[]
      if (isCurrentlyVisible) {
        nextVisible = currentVisible.filter((a) => a !== attribute)
      } else {
        nextVisible = columnOrder.filter(
          (a) => a === attribute || currentVisible.includes(a),
        )
      }
      persistLayout({ columns: columnOrder })
      navigateWithState({ ...resource.state, columns: nextVisible })
    },
    [visibleColumns, columnOrder, persistLayout, navigateWithState, resource.state],
  )

  const showAllColumns = useCallback(() => {
    const all = columnOrder
    navigateWithState({ ...resource.state, columns: all })
  }, [columnOrder, navigateWithState, resource.state])

  const reorderColumns = useCallback(
    (fromAttribute: string, toAttribute: string) => {
      if (fromAttribute === toAttribute) return
      setColumnOrder((prev) => {
        const fromIdx = prev.indexOf(fromAttribute)
        const toIdx = prev.indexOf(toAttribute)
        if (fromIdx === -1 || toIdx === -1) return prev
        const next = [...prev]
        const [moved] = next.splice(fromIdx, 1)
        next.splice(toIdx, 0, moved!)
        persistLayout({ columns: next })
        const nextVisible = next.filter((a) => visibleSet.has(a))
        navigateWithState({ ...resource.state, columns: nextVisible })
        return next
      })
    },
    [persistLayout, visibleSet, navigateWithState, resource.state],
  )

  const setColumnWidth = useCallback(
    (attribute: string, width: number) => {
      const col = columnMap.get(attribute)
      const min = col?.minWidth ?? 60
      const max = col?.maxWidth ?? 1200
      const clamped = Math.max(min, Math.min(max, Math.round(width)))
      setColumnWidths((prev) => {
        const next = { ...prev, [attribute]: clamped }
        persistLayout({ columnWidths: next })
        return next
      })
    },
    [columnMap, persistLayout],
  )

  const resetColumnWidths = useCallback(() => {
    setColumnWidths({})
    persistLayout({ columnWidths: {} })
  }, [persistLayout])

  const resetLayout = useCallback(() => {
    const defaultOrder = resource.columns.map((c) => c.attribute)
    const defaultSticky = resource.columns
      .filter((c) => c.sticky)
      .map((c) => c.attribute)
    setColumnOrder(defaultOrder)
    setColumnWidths({})
    setStickyColumns(defaultSticky)
    if (resource.rememberStateKey) clearRememberedState(resource.rememberStateKey)
    navigateWithState({
      ...resource.state,
      columns: resource.defaults.columns,
    })
  }, [resource.columns, resource.defaults.columns, resource.rememberStateKey, resource.state, navigateWithState])

  // Pagination + Infinite Scroll
  const hasMorePages = useMemo(() => {
    if (resource.paginationType === "cursor") {
      return Boolean(resource.results.nextCursor)
    }
    if (resource.paginationType === "simple") {
      return Boolean(resource.results.hasMore)
    }
    if (resource.paginationType === "full") {
      const cur = resource.results.currentPage ?? resource.state.page
      const last = resource.results.lastPage ?? 1
      return cur < last
    }
    return false
  }, [resource.paginationType, resource.results, resource.state.page])

  const goToPage = useCallback(
    (page: number) => {
      navigateWithState(
        { ...resource.state, page: Math.max(1, page), cursor: null },
        { isPageChange: true },
      )
    },
    [navigateWithState, resource.state],
  )

  const goToCursor = useCallback(
    (cursor: string | null) => {
      navigateWithState(
        { ...resource.state, cursor, page: 1 },
        { isPageChange: true },
      )
    },
    [navigateWithState, resource.state],
  )

  const setPerPage = useCallback(
    (perPage: number) => {
      navigateWithState({
        ...resource.state,
        perPage,
        page: 1,
        cursor: null,
      })
    },
    [navigateWithState, resource.state],
  )

  const loadMore = useCallback(() => {
    if (!hasMorePages || isLoadingMore || isNavigating) return
    if (resource.paginationType === "cursor" && resource.results.nextCursor) {
      navigateWithState(
        { ...resource.state, cursor: resource.results.nextCursor },
        { append: true, replace: true },
      )
    } else {
      const nextPage = (resource.results.currentPage ?? resource.state.page) + 1
      navigateWithState(
        { ...resource.state, page: nextPage },
        { append: true, replace: true },
      )
    }
  }, [
    hasMorePages,
    isLoadingMore,
    isNavigating,
    resource.paginationType,
    resource.results.nextCursor,
    resource.results.currentPage,
    resource.state,
    navigateWithState,
  ])

  const resetAll = useCallback(() => {
    setSearchInput("")
    navigateWithState({
      search: "",
      sort: resource.defaults.sort,
      filters: resource.defaults.filters,
      columns: resource.defaults.columns,
      page: 1,
      perPage: resource.defaults.perPage,
      cursor: null,
      viewId: null,
    })
  }, [navigateWithState, resource.defaults])

  const reload = useCallback(() => {
    navigateWithState(resource.state, { replace: true })
  }, [navigateWithState, resource.state])

  const isDirty = useMemo(() => {
    if (resource.state.search.trim().length > 0) return true
    if (resource.state.filters.length > 0) return true
    if (
      JSON.stringify(resource.state.sort) !==
      JSON.stringify(resource.defaults.sort)
    ) {
      return true
    }
    if (
      JSON.stringify(resource.state.columns) !==
      JSON.stringify(resource.defaults.columns)
    ) {
      return true
    }
    if (resource.state.perPage !== resource.defaults.perPage) return true
    return false
  }, [resource.state, resource.defaults])

  const isDefaultEmpty = useMemo(
    () =>
      accumulatedRows.length === 0 &&
      resource.state.search.trim().length === 0 &&
      resource.state.filters.length === 0,
    [accumulatedRows.length, resource.state.search, resource.state.filters.length],
  )

  // Selection state machine
  const [selectionState, setSelectionState] =
    useState<SelectionState>(INITIAL_SELECTION)

  const isRowSelectableFn = useCallback(
    (key: string): boolean => resource.rowMeta[key]?.selectable !== false,
    [resource.rowMeta],
  )

  const selectablePageKeys = useMemo(
    () =>
      accumulatedRows
        .map(getRowKey)
        .filter((key) => key.length > 0 && isRowSelectableFn(key)),
    [accumulatedRows, getRowKey, isRowSelectableFn],
  )

  const selectedCount = useMemo(
    () => computeSelectedCount(selectionState, resource.results.total),
    [selectionState, resource.results.total],
  )

  const isPageSelected = useMemo(
    () =>
      selectablePageKeys.length > 0 &&
      selectablePageKeys.every((k) => isRowSelected(selectionState, k)),
    [selectablePageKeys, selectionState],
  )

  const isPageIndeterminate = useMemo(() => {
    if (selectablePageKeys.length === 0) return false
    const count = selectablePageKeys.filter((k) =>
      isRowSelected(selectionState, k),
    ).length
    return count > 0 && count < selectablePageKeys.length
  }, [selectablePageKeys, selectionState])

  const selection: SelectionControls = useMemo(
    () => ({
      allSelected: selectionState.allSelected,
      selectedKeys: selectionState.selectedKeys,
      excludedKeys: selectionState.excludedKeys,
      selectedCount,
      isRowSelected: (key: string) => isRowSelected(selectionState, key),
      isRowSelectable: isRowSelectableFn,
      isPageSelected,
      isPageIndeterminate,
      toggleRow: (key: string) => {
        if (!isRowSelectableFn(key)) return
        setSelectionState((prev) => toggleRowSelection(prev, key))
      },
      togglePage: () =>
        setSelectionState((prev) =>
          togglePageSelection(prev, selectablePageKeys),
        ),
      selectAll: () => setSelectionState(selectAllRows()),
      clear: () => setSelectionState(INITIAL_SELECTION),
      payload: () => toSelectionPayload(selectionState),
    }),
    [
      selectionState,
      selectedCount,
      isRowSelectableFn,
      isPageSelected,
      isPageIndeterminate,
      selectablePageKeys,
    ],
  )

  // Actions & Exports
  const [confirmingAction, setConfirmingAction] = useState<{
    action: TableAction
    rowKey?: string
    row?: T
  } | null>(null)
  const [isPerformingAction, setIsPerformingAction] = useState(false)
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({})

  const openRowUrl = useCallback((rowUrl: RowUrl) => {
    if (rowUrl.download || rowUrl.external) {
      if (typeof window !== "undefined") {
        window.location.assign(rowUrl.url)
      }
      return
    }

    if (rowUrl.modal) {
      const visitor = getModalVisitor()
      if (visitor) {
        const modalOpts =
          typeof rowUrl.modal === "object" ? rowUrl.modal : undefined
        void visitor(rowUrl.url, modalOpts)
        return
      }
    }

    router.visit(rowUrl.url, {
      method: rowUrl.method ?? "get",
      data: (rowUrl.data as Record<string, any>) ?? undefined,
      preserveScroll: rowUrl.preserveScroll ?? false,
      preserveState: rowUrl.preserveState ?? false,
    })
  }, [])

  const prefetchUrl = useCallback((rowUrl: RowUrl) => {
    if (!rowUrl.prefetch || rowUrl.download || rowUrl.external) return
    if (typeof (router as any).prefetch === "function") {
      ;(router as any).prefetch(rowUrl.url, { method: rowUrl.method ?? "get" })
    }
  }, [])

  const executeAction = useCallback(
    async (
      action: TableAction,
      opts: { row?: T; formData?: Record<string, unknown> } = {},
    ) => {
      const rowKey = opts.row ? getRowKey(opts.row) : undefined
      const rowOverride = rowKey
        ? resource.rowMeta[rowKey]?.actions?.[action.key]
        : undefined

      if (rowOverride?.disabled) return

      // Row link action
      if (action.type === "link" && rowOverride?.url) {
        openRowUrl(rowOverride.url)
        return
      }

      const selPayload: SelectionPayload = rowKey
        ? { all: false, keys: [rowKey], excluded: [] }
        : selection.payload()

      if (options.onAction) {
        const shouldContinue = await options.onAction(action, {
          selection: selPayload,
          row: opts.row,
          formData: opts.formData,
        })
        if (shouldContinue === false) return
      }

      if (action.type === "frontend") {
        setConfirmingAction(null)
        return
      }

      const endpoint = resource.endpoints.action
      if (!endpoint || !fetcher) return

      setIsPerformingAction(true)
      setActionErrors({})
      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: (action.method ?? "post").toUpperCase(),
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({
            action: action.key,
            selection: selPayload,
            data: opts.formData ?? {},
            state: resource.state,
          }),
        })

        const body = (await res.json().catch(() => ({}))) as {
          redirect?: string
          errors?: Record<string, string | string[]>
          message?: string
        }

        if (!res.ok) {
          const flatErrors: Record<string, string> = {}
          if (body.errors) {
            for (const [k, v] of Object.entries(body.errors)) {
              flatErrors[k] = Array.isArray(v) ? (v[0] ?? "Invalid") : String(v)
            }
          } else if (body.message) {
            flatErrors._form = body.message
          }
          setActionErrors(flatErrors)
          options.onActionError?.(action, body)
          return
        }

        setConfirmingAction(null)
        if (!rowKey) selection.clear()
        options.onActionSuccess?.(action, body)

        if (body.redirect) {
          router.visit(body.redirect)
        } else if (action.refresh !== false) {
          reload()
        }
      } catch (err) {
        setActionErrors({ _form: String(err) })
        options.onActionError?.(action, err)
      } finally {
        setIsPerformingAction(false)
      }
    },
    [
      getRowKey,
      resource.rowMeta,
      resource.endpoints.action,
      resource.state,
      openRowUrl,
      selection,
      options,
      fetcher,
      reload,
    ],
  )

  const runAction = useCallback(
    async (
      action: TableAction,
      opts: {
        row?: T
        formData?: Record<string, unknown>
        skipConfirm?: boolean
      } = {},
    ) => {
      const rowKey = opts.row ? getRowKey(opts.row) : undefined
      const rowOverride = rowKey
        ? resource.rowMeta[rowKey]?.actions?.[action.key]
        : undefined
      const effectiveConfirm = rowOverride?.confirm ?? action.confirm
      const hasFields = (action.fields?.length ?? 0) > 0

      if (!opts.skipConfirm && (effectiveConfirm || hasFields)) {
        setActionErrors({})
        setConfirmingAction({ action, rowKey, row: opts.row })
        return
      }
      await executeAction(action, opts)
    },
    [getRowKey, resource.rowMeta, executeAction],
  )

  const downloadExportUrl = useCallback(
    (exp: TableExport): string | null => {
      const endpoint = resource.endpoints.export
      if (!endpoint) return null
      const url = new URL(
        endpoint,
        typeof window !== "undefined" ? window.location.origin : "http://localhost",
      )
      url.searchParams.set("export", exp.key)
      const sel = selection.payload()
      if (sel.all) {
        url.searchParams.set("all", "1")
        for (const ex of sel.excluded) url.searchParams.append("excluded[]", ex)
      } else if (sel.keys.length > 0) {
        for (const k of sel.keys) url.searchParams.append("keys[]", k)
      }
      // Forward current query state so exports honor active filters/search/sort
      const current = getCurrentUrl()
      const [, qs = ""] = current.split("?")
      if (qs) {
        const currentParams = new URLSearchParams(qs)
        for (const [k, v] of currentParams.entries()) {
          if (!url.searchParams.has(k)) url.searchParams.append(k, v)
        }
      }
      return `${url.pathname}${url.search}`
    },
    [resource.endpoints.export, selection, getCurrentUrl],
  )

  const runExport = useCallback(
    async (exp: TableExport) => {
      const endpoint = resource.endpoints.export
      if (!endpoint) return

      if (!exp.queued) {
        const href = downloadExportUrl(exp)
        if (href && typeof window !== "undefined") {
          window.location.assign(href)
        }
        return
      }

      if (!fetcher) return
      setIsPerformingAction(true)
      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({
            export: exp.key,
            selection: selection.payload(),
            state: resource.state,
          }),
        })
        const body = (await res.json().catch(() => ({}))) as { redirect?: string }
        if (res.ok && body.redirect) {
          router.visit(body.redirect)
        }
      } finally {
        setIsPerformingAction(false)
      }
    },
    [resource.endpoints.export, resource.state, downloadExportUrl, fetcher, selection],
  )

  const actions: ActionsControls<T> = useMemo(
    () => ({
      rowActions: resource.actions.filter((a) => a.asRowAction),
      bulkActions: resource.actions.filter((a) => a.asBulkAction),
      exports: resource.exports,
      confirmingAction,
      openConfirm: (action, row) => {
        setActionErrors({})
        setConfirmingAction({
          action,
          rowKey: row ? getRowKey(row) : undefined,
          row,
        })
      },
      closeConfirm: () => {
        setConfirmingAction(null)
        setActionErrors({})
      },
      submitConfirmed: async (formData) => {
        if (!confirmingAction) return
        await executeAction(confirmingAction.action, {
          row: confirmingAction.row,
          formData,
        })
      },
      runAction,
      openRowUrl,
      prefetchUrl,
      runExport,
      downloadExportUrl,
      isPerformingAction,
      actionErrors,
    }),
    [
      resource.actions,
      resource.exports,
      confirmingAction,
      getRowKey,
      executeAction,
      runAction,
      openRowUrl,
      prefetchUrl,
      runExport,
      downloadExportUrl,
      isPerformingAction,
      actionErrors,
    ],
  )

  // Saved Views / Bookmarks
  const [viewItems, setViewItems] = useState<SavedViewItem[]>(
    () => resource.views?.items ?? [],
  )
  const [isSavingView, setIsSavingView] = useState(false)

  useEffect(() => {
    setViewItems(resource.views?.items ?? [])
  }, [resource.views?.items])

  const activeView = useMemo(
    () =>
      viewItems.find(
        (v) =>
          String(v.id) ===
          String(resource.state.viewId ?? resource.views?.activeId ?? ""),
      ) ?? null,
    [viewItems, resource.state.viewId, resource.views?.activeId],
  )

  const applyView = useCallback(
    (view: SavedViewItem) => {
      navigateWithState({
        search: view.state.search ?? "",
        sort: view.state.sort ?? resource.defaults.sort,
        filters: view.state.filters ?? [],
        columns: view.state.columns ?? resource.defaults.columns,
        page: 1,
        perPage: view.state.perPage ?? resource.defaults.perPage,
        cursor: null,
        viewId: view.id,
      })
    },
    [navigateWithState, resource.defaults],
  )

  const saveView = useCallback(
    async (name: string, isDefault = false) => {
      const endpoint = resource.endpoints.views
      if (!endpoint || !fetcher || !name.trim()) return
      setIsSavingView(true)
      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({
            name: name.trim(),
            isDefault,
            state: {
              search: resource.state.search,
              sort: resource.state.sort,
              filters: resource.state.filters,
              columns: resource.state.columns,
              perPage: resource.state.perPage,
            },
          }),
        })
        if (res.ok) {
          const body = (await res.json()) as { view?: SavedViewItem }
          if (body.view) {
            setViewItems((prev) => [
              ...prev.map((v) => (isDefault ? { ...v, isDefault: false } : v)),
              body.view!,
            ])
          }
        }
      } finally {
        setIsSavingView(false)
      }
    },
    [resource.endpoints.views, resource.state, fetcher],
  )

  const updateView = useCallback(
    async (
      id: string | number,
      patch: { name?: string; isDefault?: boolean },
    ) => {
      const endpoint = resource.endpoints.views
      if (!endpoint || !fetcher) return
      setIsSavingView(true)
      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({ id, ...patch }),
        })
        if (res.ok) {
          setViewItems((prev) =>
            prev.map((v) => {
              if (String(v.id) === String(id)) return { ...v, ...patch }
              if (patch.isDefault) return { ...v, isDefault: false }
              return v
            }),
          )
        }
      } finally {
        setIsSavingView(false)
      }
    },
    [resource.endpoints.views, fetcher],
  )

  const deleteView = useCallback(
    async (id: string | number) => {
      const endpoint = resource.endpoints.views
      if (!endpoint || !fetcher) return
      setIsSavingView(true)
      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: "DELETE",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({ id }),
        })
        if (res.ok) {
          setViewItems((prev) => prev.filter((v) => String(v.id) !== String(id)))
        }
      } finally {
        setIsSavingView(false)
      }
    },
    [resource.endpoints.views, fetcher],
  )

  const views: ViewsControls = useMemo(
    () => ({
      enabled: Boolean(resource.views?.enabled),
      items: viewItems,
      activeView,
      applyView,
      saveView,
      updateView,
      deleteView,
      isSavingView,
    }),
    [
      resource.views?.enabled,
      viewItems,
      activeView,
      applyView,
      saveView,
      updateView,
      deleteView,
      isSavingView,
    ],
  )

  // Inline Editing
  const [activeCell, setActiveCell] = useState<{
    rowKey: string
    attribute: string
  } | null>(null)
  const [savingCells, setSavingCells] = useState<Record<string, boolean>>({})
  const [cellErrors, setCellErrors] = useState<Record<string, string>>({})

  const cellId = (rowKey: string, attribute: string) => `${rowKey}::${attribute}`

  const saveEdit = useCallback(
    async (
      rowKey: string,
      attribute: string,
      value: unknown,
    ): Promise<boolean> => {
      const endpoint = resource.endpoints.edit
      if (!endpoint || !fetcher) return false
      const key = cellId(rowKey, attribute)
      setSavingCells((prev) => ({ ...prev, [key]: true }))
      setCellErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })

      try {
        const csrf = getCsrfToken()
        const res = await fetcher(endpoint, {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf, "X-XSRF-TOKEN": csrf } : {}),
          },
          body: JSON.stringify({ key: rowKey, attribute, value }),
        })

        const body = (await res.json().catch(() => ({}))) as {
          error?: string
          errors?: Record<string, string | string[]>
        }

        if (!res.ok) {
          const msg =
            body.error ??
            (body.errors?.[attribute]
              ? Array.isArray(body.errors[attribute])
                ? body.errors[attribute][0]
                : String(body.errors[attribute])
              : "Failed to save")
          setCellErrors((prev) => ({ ...prev, [key]: msg ?? "Failed to save" }))
          return false
        }

        setActiveCell(null)
        options.onEditSuccess?.(rowKey, attribute, value)
        reload()
        return true
      } catch (err) {
        setCellErrors((prev) => ({ ...prev, [key]: String(err) }))
        return false
      } finally {
        setSavingCells((prev) => {
          const next = { ...prev }
          delete next[key]
          return next
        })
      }
    },
    [resource.endpoints.edit, fetcher, options, reload],
  )

  const editing: EditingControls = useMemo(
    () => ({
      activeCell,
      startEdit: (rowKey, attribute) => setActiveCell({ rowKey, attribute }),
      cancelEdit: () => setActiveCell(null),
      saveEdit,
      isSaving: (rowKey, attribute) => Boolean(savingCells[cellId(rowKey, attribute)]),
      getError: (rowKey, attribute) => cellErrors[cellId(rowKey, attribute)] ?? null,
      clearError: (rowKey, attribute) =>
        setCellErrors((prev) => {
          const next = { ...prev }
          delete next[cellId(rowKey, attribute)]
          return next
        }),
    }),
    [activeCell, saveEdit, savingCells, cellErrors],
  )

  // Expandable Rows (eager or lazy via signed endpoint)
  const [expandedKeys, setExpandedKeys] = useState<string[]>([])
  const [expandedCache, setExpandedCache] = useState<
    Record<string, { data: unknown; loading: boolean; error: string | null }>
  >({})

  const fetchExpandedRow = useCallback(
    async (rowKey: string) => {
      const inline = resource.rowMeta[rowKey]?.expandedData
      if (inline !== undefined) {
        setExpandedCache((prev) => ({
          ...prev,
          [rowKey]: { data: inline, loading: false, error: null },
        }))
        return
      }
      const endpoint = resource.endpoints.expand
      if (!endpoint || !fetcher) return

      setExpandedCache((prev) => ({
        ...prev,
        [rowKey]: { data: prev[rowKey]?.data ?? null, loading: true, error: null },
      }))

      try {
        const sep = endpoint.includes("?") ? "&" : "?"
        const res = await fetcher(
          `${endpoint}${sep}key=${encodeURIComponent(rowKey)}`,
          {
            headers: { Accept: "application/json" },
            credentials: "same-origin",
          },
        )
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        const body = (await res.json()) as { data?: unknown }
        setExpandedCache((prev) => ({
          ...prev,
          [rowKey]: { data: body.data ?? body, loading: false, error: null },
        }))
      } catch (err) {
        setExpandedCache((prev) => ({
          ...prev,
          [rowKey]: { data: null, loading: false, error: String(err) },
        }))
      }
    },
    [resource.rowMeta, resource.endpoints.expand, fetcher],
  )

  const toggleExpand = useCallback(
    (rowKey: string) => {
      setExpandedKeys((prev) => {
        const exists = prev.includes(rowKey)
        if (exists) return prev.filter((k) => k !== rowKey)
        if (!expandedCache[rowKey]) {
          void fetchExpandedRow(rowKey)
        }
        return [...prev, rowKey]
      })
    },
    [expandedCache, fetchExpandedRow],
  )

  const expansion: ExpansionControls = useMemo(
    () => ({
      enabled: resource.expandable,
      expandedKeys,
      isExpanded: (rowKey) => expandedKeys.includes(rowKey),
      toggleExpand,
      expandAll: () => {
        const keys = accumulatedRows
          .map(getRowKey)
          .filter((k) => resource.rowMeta[k]?.expandable !== false)
        setExpandedKeys(keys)
        for (const k of keys) {
          if (!expandedCache[k]) void fetchExpandedRow(k)
        }
      },
      collapseAll: () => setExpandedKeys([]),
      getExpandedState: (rowKey) => {
        const inline = resource.rowMeta[rowKey]?.expandedData
        const cached = expandedCache[rowKey]
        return {
          data: cached?.data ?? inline ?? null,
          loading: cached?.loading ?? false,
          error: cached?.error ?? null,
          retry: () => {
            void fetchExpandedRow(rowKey)
          },
        }
      },
    }),
    [
      resource.expandable,
      resource.rowMeta,
      expandedKeys,
      toggleExpand,
      accumulatedRows,
      getRowKey,
      expandedCache,
      fetchExpandedRow,
    ],
  )

  const table: TableControls<T> = useMemo(
    () => ({
      rows: accumulatedRows,
      getRowKey,
      getRowMeta,
      search: searchInput,
      setSearch,
      clearSearch,
      parsedSearch,
      sort: resource.state.sort,
      toggleSort,
      setSort,
      getSortDirection,
      getSortIndex,
      filters: resource.filters,
      activeFilters: resource.state.filters,
      setFilter,
      removeFilter,
      resetFilters,
      columns: resource.columns,
      orderedColumns,
      visibleColumns,
      toggleColumn,
      showAllColumns,
      reorderColumns,
      columnWidths,
      setColumnWidth,
      resetColumnWidths,
      resetLayout,
      page: resource.results.currentPage ?? resource.state.page,
      perPage: resource.state.perPage,
      goToPage,
      goToCursor,
      setPerPage,
      loadMore,
      hasMorePages,
      isNavigating,
      isLoadingMore,
      isDirty,
      isDefaultEmpty,
      resetAll,
      reload,
      filterOptions,
      loadingFilterOptions,
      loadFilterOptions,
      announcement,
      t,
    }),
    [
      accumulatedRows,
      getRowKey,
      getRowMeta,
      searchInput,
      setSearch,
      clearSearch,
      parsedSearch,
      resource.state.sort,
      resource.state.filters,
      resource.state.page,
      resource.state.perPage,
      resource.results.currentPage,
      resource.filters,
      resource.columns,
      toggleSort,
      setSort,
      getSortDirection,
      getSortIndex,
      setFilter,
      removeFilter,
      resetFilters,
      orderedColumns,
      visibleColumns,
      toggleColumn,
      showAllColumns,
      reorderColumns,
      columnWidths,
      setColumnWidth,
      resetColumnWidths,
      resetLayout,
      goToPage,
      goToCursor,
      setPerPage,
      loadMore,
      hasMorePages,
      isNavigating,
      isLoadingMore,
      isDirty,
      isDefaultEmpty,
      resetAll,
      reload,
      filterOptions,
      loadingFilterOptions,
      loadFilterOptions,
      announcement,
      t,
    ],
  )

  const sticky: StickyControls = useMemo(
    () => ({
      ...stickyLayout,
      stickyColumns,
      selectColumnWidth: leadingWidths.select,
      expandColumnWidth: leadingWidths.expand,
      toggleStickyColumn,
      registerColumnWidth,
    }),
    [
      stickyLayout,
      stickyColumns,
      leadingWidths.select,
      leadingWidths.expand,
      toggleStickyColumn,
      registerColumnWidth,
    ],
  )

  return {
    resource,
    table,
    actions,
    views,
    editing,
    expansion,
    selection,
    sticky,
    tableContainerRef,
  }
}
