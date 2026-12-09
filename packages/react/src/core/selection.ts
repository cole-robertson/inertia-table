export interface SelectionState {
  allSelected: boolean
  selectedKeys: string[]
  excludedKeys: string[]
}

export interface SelectionPayload {
  all: boolean
  keys: string[]
  excluded: string[]
}

export const INITIAL_SELECTION: SelectionState = {
  allSelected: false,
  selectedKeys: [],
  excludedKeys: [],
}

export function isRowSelected(state: SelectionState, key: string): boolean {
  if (state.allSelected) {
    return !state.excludedKeys.includes(key)
  }
  return state.selectedKeys.includes(key)
}

export function toggleRowSelection(
  state: SelectionState,
  key: string,
): SelectionState {
  if (state.allSelected) {
    const excluded = state.excludedKeys.includes(key)
      ? state.excludedKeys.filter((k) => k !== key)
      : [...state.excludedKeys, key]
    return { ...state, excludedKeys: excluded }
  }

  const selected = state.selectedKeys.includes(key)
    ? state.selectedKeys.filter((k) => k !== key)
    : [...state.selectedKeys, key]
  return { ...state, selectedKeys: selected }
}

export function togglePageSelection(
  state: SelectionState,
  selectablePageKeys: string[],
): SelectionState {
  if (selectablePageKeys.length === 0) return state

  const allOnPageSelected = selectablePageKeys.every((k) =>
    isRowSelected(state, k),
  )

  if (state.allSelected) {
    if (allOnPageSelected) {
      const merged = new Set([...state.excludedKeys, ...selectablePageKeys])
      return { ...state, excludedKeys: Array.from(merged) }
    }
    const pageSet = new Set(selectablePageKeys)
    return {
      ...state,
      excludedKeys: state.excludedKeys.filter((k) => !pageSet.has(k)),
    }
  }

  if (allOnPageSelected) {
    const pageSet = new Set(selectablePageKeys)
    return {
      ...state,
      selectedKeys: state.selectedKeys.filter((k) => !pageSet.has(k)),
    }
  }

  const merged = new Set([...state.selectedKeys, ...selectablePageKeys])
  return { ...state, selectedKeys: Array.from(merged) }
}

export function selectAllRows(): SelectionState {
  return {
    allSelected: true,
    selectedKeys: [],
    excludedKeys: [],
  }
}

export function computeSelectedCount(
  state: SelectionState,
  totalRows: number | null | undefined,
): number {
  if (state.allSelected) {
    const base = totalRows ?? 0
    return Math.max(0, base - state.excludedKeys.length)
  }
  return state.selectedKeys.length
}

export function toSelectionPayload(state: SelectionState): SelectionPayload {
  return {
    all: state.allSelected,
    keys: state.allSelected ? [] : state.selectedKeys,
    excluded: state.allSelected ? state.excludedKeys : [],
  }
}
