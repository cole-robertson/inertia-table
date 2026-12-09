export type Alignment = "left" | "center" | "right"

export type Variant =
  | "default"
  | "primary"
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "danger"

export type PaginationType = "full" | "simple" | "cursor"

export type ScrollPosition = "topOfPage" | "topOfTable" | "preserve"

export type BulkSelectionType = "page" | "all"

export type Clause =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "starts_with"
  | "ends_with"
  | "greater_than"
  | "greater_than_or_equal"
  | "less_than"
  | "less_than_or_equal"
  | "between"
  | "in"
  | "not_in"
  | "is_set"
  | "is_not_set"
  | "before"
  | "after"
  | "on_or_before"
  | "on_or_after"

export type EditorType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "datetime"
  | "time"
  | "checkbox"
  | "toggle"
  | "dropdown"
  | "multiselect"

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface ColumnEditor {
  editor: EditorType
  options?: SelectOption[] | null
  multiple?: boolean
  required?: boolean
  placeholder?: string | null
  step?: number | string | null
  min?: number | string | null
  max?: number | string | null
}

export interface ColumnAggregate {
  type: "sum" | "avg" | "min" | "max" | "count"
  scope: "filtered" | "page"
}

export interface BadgeStyle {
  variant: Variant
  label?: string | null
  icon?: string | null
}

export interface TableColumn {
  attribute: string
  header: string
  type: string
  sortable: boolean
  searchable: boolean
  toggleable: boolean
  visible: boolean
  hidden?: boolean
  alignment: Alignment
  wrap?: boolean
  truncate?: boolean
  tooltip?: string | null
  headerClass?: string | null
  cellClass?: string | null
  stickable?: boolean
  sticky?: boolean
  resizable?: boolean
  minWidth?: number | null
  maxWidth?: number | null
  reorderable?: boolean
  asDropdown?: boolean | "auto" | null
  editable?: ColumnEditor | null
  aggregate?: ColumnAggregate | null
  badgeVariants?: Record<string, BadgeStyle> | null
  meta?: Record<string, unknown>
}

export interface DatePreset {
  key: string
  label: string
  clause: Clause
  value: string | [string, string]
}

export interface TableFilter {
  attribute: string
  label: string
  type: string
  clauses: Clause[]
  defaultClause: Clause
  nullable?: boolean
  options?: SelectOption[] | null
  lazyOptions?: boolean
  multiple?: boolean
  includeTime?: boolean
  presets?: DatePreset[]
  timezone?: string | null
  searchKey?: string | null
  meta?: Record<string, unknown>
}

export interface ActionConfirm {
  title: string
  message: string
  confirmButton?: string | null
  cancelButton?: string | null
}

export interface ActionField {
  name: string
  label: string
  type: "text" | "textarea" | "number" | "select" | "checkbox" | "date"
  required?: boolean
  placeholder?: string | null
  options?: SelectOption[] | null
  defaultValue?: unknown
}

export interface ModalVisitOptions {
  navigate?: boolean
  config?: Record<string, unknown>
  method?: "get" | "post" | "put" | "patch" | "delete"
  data?: Record<string, unknown>
  [key: string]: unknown
}

export interface RowUrl {
  url: string
  method?: "get" | "post" | "put" | "patch" | "delete"
  preserveScroll?: boolean
  preserveState?: boolean
  prefetch?: boolean
  download?: boolean
  external?: boolean
  modal?: boolean | ModalVisitOptions
  data?: Record<string, unknown>
}

export interface TableAction {
  key: string
  label: string
  type: "link" | "action" | "frontend"
  asRowAction: boolean
  asBulkAction: boolean
  variant: Variant
  asButton?: boolean
  icon?: string | null
  tooltip?: string | null
  confirm?: ActionConfirm | null
  fields?: ActionField[]
  method?: "get" | "post" | "put" | "patch" | "delete"
  prefetch?: boolean
  download?: boolean
  modal?: boolean | ModalVisitOptions
  refresh?: boolean
  dataAttributes?: Record<string, string>
  meta?: Record<string, unknown>
}

export interface TableExport {
  key: string
  label: string
  format: "csv" | "xlsx" | "pdf" | "json" | string
  filename: string
  queued?: boolean
  selectedOnly?: boolean
  icon?: string | null
  dataAttributes?: Record<string, string>
  meta?: Record<string, unknown>
}

export interface SavedViewItem {
  id: string | number
  name: string
  state: Partial<TableState>
  isDefault?: boolean
  shared?: boolean
  createdAt?: string | null
}

export interface TableViewsConfig {
  enabled: boolean
  items: SavedViewItem[]
  activeId?: string | number | null
  allowCreate?: boolean
  allowDelete?: boolean
  allowDefault?: boolean
}

export interface EmptyStateAction {
  label: string
  url: string
  variant?: Variant
  icon?: string | null
  modal?: boolean | ModalVisitOptions
  className?: string | null
}

export interface TableEmptyState {
  title: string
  message?: string | null
  icon?: string | false | null
  actions?: EmptyStateAction[]
  dataAttributes?: Record<string, string>
  meta?: Record<string, unknown>
}

export interface PaginationLink {
  url: string | null
  label: string
  page: number | null
  active: boolean
}

export interface TableResults<T = Record<string, unknown>> {
  data: T[]
  currentPage?: number | null
  lastPage?: number | null
  perPage: number
  total?: number | null
  from?: number | null
  to?: number | null
  hasMore?: boolean | null
  nextCursor?: string | null
  prevCursor?: string | null
  path?: string | null
  links?: PaginationLink[] | null
}

export interface TableAggregateResult {
  value: number | string | null
  formatted: string
}

export interface SortEntry {
  attribute: string
  direction: "asc" | "desc"
}

export interface ActiveFilter {
  attribute: string
  clause: Clause
  value: unknown
}

export interface TableState {
  search: string
  sort: SortEntry[]
  filters: ActiveFilter[]
  columns: string[]
  columnWidths?: Record<string, number>
  stickyColumns?: string[]
  page: number
  perPage: number
  cursor?: string | null
  viewId?: string | number | null
}

export interface TableDefaults {
  sort: SortEntry[]
  columns: string[]
  perPage: number
  filters: ActiveFilter[]
}

export interface SearchSyntaxKey {
  key: string
  label: string
  type: string
  examples?: string[]
}

export interface SearchSyntaxToken {
  raw: string
  key?: string | null
  negated?: boolean
  operator?: string | null
  value: string | string[]
  valid: boolean
  error?: string | null
}

export interface TableSearchSyntax {
  enabled: boolean
  help?: boolean
  keys: SearchSyntaxKey[]
  tokens?: SearchSyntaxToken[]
  diagnostics?: string[]
}

export interface CellImage {
  url: string
  alt?: string | null
  title?: string | null
  size?: "xs" | "sm" | "md" | "lg" | "xl"
  shape?: "square" | "rounded" | "circle"
  position?: "start" | "end"
  icon?: string | null
}

export interface RowActionOverride {
  label?: string | null
  disabled?: boolean
  hidden?: boolean
  url?: RowUrl | null
  confirm?: ActionConfirm | null
}

export interface TableRowMeta {
  url?: RowUrl | null
  cellUrls?: Record<string, RowUrl>
  images?: Record<string, CellImage | CellImage[]>
  formatted?: Record<string, unknown>
  badges?: Record<string, BadgeStyle>
  selectable?: boolean
  expandable?: boolean
  expandedData?: unknown
  editableColumns?: Record<string, boolean>
  actions?: Record<string, RowActionOverride>
  dataAttributes?: Record<string, string>
}

export interface TableEndpoints {
  action?: string | null
  edit?: string | null
  expand?: string | null
  filterOptions?: string | null
  export?: string | null
  views?: string | null
}

export type InfiniteScrollConfig =
  | boolean
  | {
      mode: "auto" | "button"
      label?: string
    }

export interface TableResource<T = Record<string, unknown>> {
  version: 1
  name: string
  primaryKey: string
  propName?: string | null
  reloadProps?: string[]
  columns: TableColumn[]
  filters: TableFilter[]
  actions: TableAction[]
  exports: TableExport[]
  views: TableViewsConfig | null
  emptyState: TableEmptyState | null
  results: TableResults<T>
  aggregates: Record<string, TableAggregateResult>
  state: TableState
  defaults: TableDefaults
  search: string[]
  searchAutofocus?: boolean
  searchSyntax?: TableSearchSyntax | null
  multiSort: boolean
  pagination: boolean
  paginationType: PaginationType | null
  infiniteScroll?: InfiniteScrollConfig
  perPageOptions: number[]
  scrollPositionAfterPageChange: ScrollPosition
  stickyHeader: boolean
  reorderableColumns: boolean
  resizableColumns: boolean
  expandable: boolean
  selectable: boolean
  bulkSelectionType: BulkSelectionType
  rememberStateKey?: string | null
  endpoints: TableEndpoints
  rowMeta: Record<string, TableRowMeta>
  partClasses?: Record<string, string>
  meta?: Record<string, unknown>
}
