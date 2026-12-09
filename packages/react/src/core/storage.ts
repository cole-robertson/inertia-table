import type { TableState } from "./types"

export interface RememberedTableState {
  columns?: string[]
  columnWidths?: Record<string, number>
  stickyColumns?: string[]
  perPage?: number
  search?: string
  sort?: TableState["sort"]
  filters?: TableState["filters"]
}

const PREFIX = "inertia-table:state:"

export function loadRememberedState(key: string): RememberedTableState | null {
  if (typeof window === "undefined" || !key) return null
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${key}`)
    if (!raw) return null
    return JSON.parse(raw) as RememberedTableState
  } catch {
    return null
  }
}

export function saveRememberedState(
  key: string,
  state: RememberedTableState,
): void {
  if (typeof window === "undefined" || !key) return
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(state))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearRememberedState(key: string): void {
  if (typeof window === "undefined" || !key) return
  try {
    window.localStorage.removeItem(`${PREFIX}${key}`)
  } catch {
    // Ignore storage errors
  }
}
