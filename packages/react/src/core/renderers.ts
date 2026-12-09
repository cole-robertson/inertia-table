import type { ComponentType } from "react"
import type {
  ActiveFilter,
  Clause,
  SelectOption,
  TableColumn,
  TableFilter,
  TableRowMeta,
} from "./types"

export interface ColumnRendererProps<T = Record<string, unknown>> {
  item: T
  column: TableColumn
  value: unknown
  formattedValue: unknown
  rowMeta?: TableRowMeta
}

export interface FilterRendererProps {
  filter: TableFilter
  activeFilter?: ActiveFilter
  options: SelectOption[]
  loadingOptions: boolean
  onChange: (clause: Clause, value: unknown) => void
  onRemove: () => void
}

const columnRenderers = new Map<string, ComponentType<ColumnRendererProps<any>>>()
const filterRenderers = new Map<string, ComponentType<FilterRendererProps>>()

export function registerColumnRenderer<T = Record<string, unknown>>(
  type: string,
  component: ComponentType<ColumnRendererProps<T>>,
): void {
  columnRenderers.set(type, component as ComponentType<ColumnRendererProps<any>>)
}

export function getColumnRenderer(
  type: string,
): ComponentType<ColumnRendererProps<any>> | undefined {
  return columnRenderers.get(type)
}

export function registerFilterRenderer(
  type: string,
  component: ComponentType<FilterRendererProps>,
): void {
  filterRenderers.set(type, component)
}

export function getFilterRenderer(
  type: string,
): ComponentType<FilterRendererProps> | undefined {
  return filterRenderers.get(type)
}

export function clearRenderers(): void {
  columnRenderers.clear()
  filterRenderers.clear()
}
