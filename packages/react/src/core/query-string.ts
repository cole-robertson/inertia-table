import type { ActiveFilter, Clause, SortEntry, TableDefaults, TableState } from "./types"

export interface ParsedQueryState {
  search: string
  sort: SortEntry[]
  filters: ActiveFilter[]
  columns: string[]
  page: number
  perPage: number | null
  cursor: string | null
  viewId: string | null
}

/**
 * Parses URL query parameters (with or without leading `?`) for a given table name.
 * Matches `protocol/url-state.md` identically across TypeScript, Ruby, and Rust.
 */
export function parseTableQuery(
  queryString: string,
  tableName = "default",
): ParsedQueryState {
  const raw = queryString.startsWith("?") ? queryString.slice(1) : queryString
  const params = new URLSearchParams(raw)
  const isDefault = !tableName || tableName === "default"
  const prefix = isDefault ? "" : `${tableName}`

  const getKey = (key: string) => (isDefault ? key : `${prefix}[${key}]`)

  const search = params.get(getKey("search")) ?? ""
  const sortRaw = params.get(getKey("sort")) ?? ""
  const sort = parseSortParam(sortRaw)
  const columnsRaw = params.get(getKey("columns")) ?? ""
  const columns = columnsRaw
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)

  const pageRaw = params.get(getKey("page"))
  const parsedPage = pageRaw ? Number.parseInt(pageRaw, 10) : 1
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1

  const perPageRaw = params.get(getKey("perPage"))
  const parsedPerPage = perPageRaw ? Number.parseInt(perPageRaw, 10) : Number.NaN
  const perPage =
    Number.isFinite(parsedPerPage) && parsedPerPage >= 1 ? parsedPerPage : null

  const cursor = params.get(getKey("cursor")) || null
  const viewId = params.get(getKey("view")) || null

  const filterPrefix = isDefault ? "filters[" : `${prefix}[filters][`
  const filterMap = new Map<
    string,
    { clause?: Clause; scalar?: string; array?: string[] }
  >()

  for (const [k, v] of params.entries()) {
    if (!k.startsWith(filterPrefix)) continue
    const rest = k.slice(filterPrefix.length)
    // Expected shapes:
    //   <attr>][clause]
    //   <attr>][value]
    //   <attr>][value][]
    //   <attr>][value][0]
    const closeIdx = rest.indexOf("]")
    if (closeIdx === -1) continue
    const attr = rest.slice(0, closeIdx)
    const tail = rest.slice(closeIdx + 1)
    if (!attr) continue

    let entry = filterMap.get(attr)
    if (!entry) {
      entry = {}
      filterMap.set(attr, entry)
    }

    if (tail === "[clause]") {
      entry.clause = v as Clause
    } else if (tail === "[value]") {
      entry.scalar = v
    } else if (tail === "[value][]" || /^\[value\]\[\d+\]$/.test(tail)) {
      if (!entry.array) entry.array = []
      entry.array.push(v)
    }
  }

  const filters: ActiveFilter[] = []
  for (const [attribute, entry] of filterMap.entries()) {
    const clause = entry.clause ?? "equals"
    const value =
      entry.array !== undefined
        ? entry.array
        : entry.scalar !== undefined
          ? entry.scalar
          : null
    filters.push({ attribute, clause, value })
  }

  return { search, sort, filters, columns, page, perPage, cursor, viewId }
}

export function parseSortParam(raw: string): SortEntry[] {
  if (!raw.trim()) return []
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith("-")) {
        return { attribute: part.slice(1), direction: "desc" as const }
      }
      return { attribute: part, direction: "asc" as const }
    })
    .filter((entry) => entry.attribute.length > 0)
}

export function serializeSortParam(sort: SortEntry[]): string {
  return sort
    .map((s) => (s.direction === "desc" ? `-${s.attribute}` : s.attribute))
    .join(",")
}

function sameSort(a: SortEntry[], b: SortEntry[]): boolean {
  if (a.length !== b.length) return false
  return a.every(
    (item, i) =>
      b[i]?.attribute === item.attribute && b[i]?.direction === item.direction,
  )
}

function sameStringArray(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  return a.every((item, i) => b[i] === item)
}

const RESERVED_KEYS = new Set([
  "search",
  "sort",
  "columns",
  "page",
  "perPage",
  "cursor",
  "view",
])

/**
 * Merges updated table state into an existing URL (preserving unrelated params
 * and sibling named tables), omitting default values per `protocol/url-state.md`.
 */
export function buildTableUrl(
  currentUrl: string,
  tableName: string,
  state: TableState,
  defaults: TableDefaults,
): string {
  const [pathname = "/", existingQuery = ""] = currentUrl.split("?")
  const params = new URLSearchParams(existingQuery)
  const isDefault = !tableName || tableName === "default"

  // Remove only this table's existing keys
  const keysToDelete: string[] = []
  for (const key of params.keys()) {
    if (isDefault) {
      if (RESERVED_KEYS.has(key) || key.startsWith("filters[")) {
        keysToDelete.push(key)
      }
    } else if (key.startsWith(`${tableName}[`)) {
      keysToDelete.push(key)
    }
  }
  for (const key of keysToDelete) {
    params.delete(key)
  }

  const fmtKey = (k: string) => (isDefault ? k : `${tableName}[${k}]`)

  if (state.search.trim().length > 0) {
    params.set(fmtKey("search"), state.search)
  }

  if (state.sort.length > 0 && !sameSort(state.sort, defaults.sort)) {
    params.set(fmtKey("sort"), serializeSortParam(state.sort))
  }

  for (const f of state.filters) {
    const base = isDefault
      ? `filters[${f.attribute}]`
      : `${tableName}[filters][${f.attribute}]`
    params.set(`${base}[clause]`, f.clause)
    if (f.clause === "is_set" || f.clause === "is_not_set") {
      continue
    }
    if (Array.isArray(f.value)) {
      for (const item of f.value) {
        params.append(`${base}[value][]`, String(item))
      }
    } else if (f.value !== null && f.value !== undefined && f.value !== "") {
      params.set(`${base}[value]`, String(f.value))
    }
  }

  if (
    state.columns.length > 0 &&
    !sameStringArray(state.columns, defaults.columns)
  ) {
    params.set(fmtKey("columns"), state.columns.join(","))
  }

  if (state.perPage && state.perPage !== defaults.perPage) {
    params.set(fmtKey("perPage"), String(state.perPage))
  }

  if (state.cursor) {
    params.set(fmtKey("cursor"), state.cursor)
  } else if (state.page > 1) {
    params.set(fmtKey("page"), String(state.page))
  }

  if (state.viewId !== null && state.viewId !== undefined && state.viewId !== "") {
    params.set(fmtKey("view"), String(state.viewId))
  }

  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}
