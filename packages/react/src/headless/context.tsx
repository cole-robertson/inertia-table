import { createContext, useContext, type ReactNode } from "react"
import type { UseTableInstanceReturn } from "./useTableInstance"

const TableContext = createContext<UseTableInstanceReturn<any> | null>(null)

export interface TableProviderProps<T = Record<string, unknown>> {
  instance: UseTableInstanceReturn<T>
  children: ReactNode
}

export function TableProvider<T = Record<string, unknown>>({
  instance,
  children,
}: TableProviderProps<T>) {
  return (
    <TableContext.Provider value={instance}>{children}</TableContext.Provider>
  )
}

export function useTableContext<
  T = Record<string, unknown>,
>(): UseTableInstanceReturn<T> {
  const ctx = useContext(TableContext)
  if (!ctx) {
    throw new Error("useTableContext must be used inside a <TableProvider> or <Table>")
  }
  return ctx as UseTableInstanceReturn<T>
}
