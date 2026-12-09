import type { TableColumn } from "./types"

export interface StickyLayout {
  leftPinned: string[]
  rightPinned: string[]
  leftOffsets: Record<string, number>
  rightOffsets: Record<string, number>
}

/**
 * Consecutive sticky columns at the start of visible columns pin to the left;
 * consecutive sticky columns at the end pin to the right.
 */
export function computeStickyLayout(
  visibleColumns: TableColumn[],
  stickySet: Set<string>,
  measuredWidths: Record<string, number>,
  leadingOffset = 0,
): StickyLayout {
  const leftPinned: string[] = []
  const rightPinned: string[] = []

  for (const col of visibleColumns) {
    if (stickySet.has(col.attribute)) {
      leftPinned.push(col.attribute)
    } else {
      break
    }
  }

  for (let i = visibleColumns.length - 1; i >= leftPinned.length; i--) {
    const col = visibleColumns[i]!
    if (stickySet.has(col.attribute)) {
      rightPinned.unshift(col.attribute)
    } else {
      break
    }
  }

  const leftOffsets: Record<string, number> = {}
  let leftAcc = leadingOffset
  for (const attr of leftPinned) {
    leftOffsets[attr] = leftAcc
    leftAcc += measuredWidths[attr] ?? 150
  }

  const rightOffsets: Record<string, number> = {}
  let rightAcc = 0
  for (let i = rightPinned.length - 1; i >= 0; i--) {
    const attr = rightPinned[i]!
    rightOffsets[attr] = rightAcc
    rightAcc += measuredWidths[attr] ?? 150
  }

  return { leftPinned, rightPinned, leftOffsets, rightOffsets }
}
