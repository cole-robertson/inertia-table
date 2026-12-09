import type { ModalVisitOptions } from "./types"

export type ModalVisitor = (
  url: string,
  options?: ModalVisitOptions,
) => void | Promise<unknown>

let registeredModalVisitor: ModalVisitor | null = null

/**
 * Register a modal navigation function (e.g. `visitModal` from `@inertiaui/modal-react`).
 */
export function registerModalVisitor(visitor: ModalVisitor | null): void {
  registeredModalVisitor = visitor
}

export function getModalVisitor(): ModalVisitor | null {
  return registeredModalVisitor
}
