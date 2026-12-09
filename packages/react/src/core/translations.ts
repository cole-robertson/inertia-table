export type TranslationValue =
  | string
  | ((params: Record<string, string | number>) => string)

export type TranslationsMap = Record<string, TranslationValue>

export const DEFAULT_TRANSLATIONS: Record<string, string> = {
  search_placeholder: "Search...",
  search_clear: "Clear search",
  search_syntax_help: "Search syntax",
  actions: "Actions",
  exports: "Export",
  filters: "Filters",
  add_filter: "Add filter",
  reset_filters: "Reset filters",
  reset: "Reset",
  columns: "Columns",
  show_all_columns: "Show all",
  reset_columns: "Reset layout",
  pin_column: "Pin column",
  unpin_column: "Unpin column",
  views: "Views",
  save_view: "Save current view",
  view_name_placeholder: "View name...",
  set_as_default: "Set as default",
  delete_view: "Delete view",
  no_views: "No saved views yet",
  no_results: "No results found",
  no_rows_selected: "No rows selected",
  selected_rows: ":count row(s) selected",
  selected_rows_of_total: ":count of :total rows selected",
  select_all_rows: "Select all :total rows",
  clear_selection: "Clear selection",
  rows_per_page: "Rows per page",
  showing_results: "Showing :from to :to of :total results",
  page_of: "Page :current of :last",
  page_simple: "Page :current",
  first_page: "Go to first page",
  previous_page: "Previous",
  next_page: "Next",
  last_page: "Go to last page",
  load_more: "Load more",
  loading: "Loading...",
  loading_details: "Loading details...",
  retry: "Try again",
  confirm: "Confirm",
  cancel: "Cancel",
  save: "Save",
  edit: "Edit",
  yes: "Yes",
  no: "No",
  apply: "Apply",
  all: "All",
  true_label: "Yes",
  false_label: "No",
  // Filter clauses
  clause_equals: "is",
  clause_not_equals: "is not",
  clause_contains: "contains",
  clause_not_contains: "does not contain",
  clause_starts_with: "starts with",
  clause_ends_with: "ends with",
  clause_greater_than: "is greater than",
  clause_greater_than_or_equal: "is at least",
  clause_less_than: "is less than",
  clause_less_than_or_equal: "is at most",
  clause_between: "is between",
  clause_in: "is any of",
  clause_not_in: "is none of",
  clause_is_set: "is set",
  clause_is_not_set: "is empty",
  clause_before: "is before",
  clause_after: "is after",
  clause_on_or_before: "is on or before",
  clause_on_or_after: "is on or after",
  // Aggregates
  aggregate_sum: "Sum",
  aggregate_avg: "Avg",
  aggregate_min: "Min",
  aggregate_max: "Max",
  aggregate_count: "Count",
}

let globalTranslations: TranslationsMap = { ...DEFAULT_TRANSLATIONS }

export function setTranslations(overrides: TranslationsMap): void {
  globalTranslations = { ...globalTranslations, ...overrides }
}

export function resetTranslations(): void {
  globalTranslations = { ...DEFAULT_TRANSLATIONS }
}

export function getTranslations(): TranslationsMap {
  return globalTranslations
}

export function translate(
  key: string,
  params: Record<string, string | number> = {},
  localOverrides?: TranslationsMap,
): string {
  const entry =
    localOverrides?.[key] ?? globalTranslations[key] ?? DEFAULT_TRANSLATIONS[key] ?? key

  if (typeof entry === "function") {
    return entry(params)
  }

  return entry.replace(/:([a-zA-Z0-9_]+)/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `:${token}`,
  )
}
