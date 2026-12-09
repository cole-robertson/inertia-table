import { useEffect, useRef, useState, type ReactNode } from "react"
import { getColumnRenderer, type ColumnRendererProps } from "../core/renderers"
import type {
  CellImage,
  TableColumn,
  TableRowMeta,
} from "../core/types"
import { useTableContext } from "../headless/context"
import { MoreHorizontalIcon, PencilIcon, renderIcon } from "./Icons"
import { InlineEditor } from "./InlineEditor"

export interface CellProps<T = Record<string, unknown>> {
  item: T
  rowKey: string
  column: TableColumn
  rowMeta?: TableRowMeta
  isNarrow: boolean
  customCell?: (props: ColumnRendererProps<T>) => ReactNode
}

function readAttr(item: unknown, attr: string): unknown {
  if (!item || typeof item !== "object") return undefined
  const rec = item as Record<string, unknown>
  if (attr in rec) return rec[attr]
  let cur: unknown = rec
  for (const part of attr.split(".")) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return cur
}

const IMAGE_SIZES: Record<NonNullable<CellImage["size"]>, string> = {
  xs: "1.25rem",
  sm: "1.75rem",
  md: "2.25rem",
  lg: "3rem",
  xl: "4rem",
}

function ImageList({ images }: { images: CellImage | CellImage[] }) {
  const list = Array.isArray(images) ? images : [images]
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}>
      {list.map((img, i) => {
        const px = IMAGE_SIZES[img.size ?? "sm"]
        const radius =
          img.shape === "circle"
            ? "9999px"
            : img.shape === "square"
              ? "0"
              : "0.375rem"
        if (img.icon && !img.url) {
          return (
            <span key={i} title={img.title ?? undefined}>
              {renderIcon(img.icon)}
            </span>
          )
        }
        return (
          <img
            key={`${img.url}-${i}`}
            src={img.url}
            alt={img.alt ?? ""}
            title={img.title ?? undefined}
            style={{
              width: px,
              height: px,
              objectFit: "cover",
              borderRadius: radius,
              flexShrink: 0,
            }}
          />
        )
      })}
    </span>
  )
}

function ActionCell<T>({
  item,
  rowKey,
  column,
  rowMeta,
  isNarrow,
}: {
  item: T
  rowKey: string
  column: TableColumn
  rowMeta?: TableRowMeta
  isNarrow: boolean
}) {
  const { actions } = useTableContext<T>()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  const visibleActions = actions.rowActions.filter((act) => {
    const ov = rowMeta?.actions?.[act.key]
    if (ov?.hidden) return false
    if (act.type === "link" && !ov?.url) return false
    return true
  })

  if (visibleActions.length === 0) return null

  const useDropdown =
    column.asDropdown === true ||
    (column.asDropdown !== false && isNarrow && visibleActions.length > 1)

  if (useDropdown) {
    return (
      <div
        ref={ref}
        style={{ position: "relative", display: "inline-flex" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="it-btn it-btn-ghost it-btn-sm"
          aria-label="Row actions"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <MoreHorizontalIcon size={15} />
        </button>
        {open && (
          <div className="it-popover" style={{ minWidth: "11rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
              {visibleActions.map((act) => {
                const ov = rowMeta?.actions?.[act.key]
                const label = ov?.label ?? act.label
                return (
                  <button
                    key={act.key}
                    type="button"
                    className="it-btn it-btn-ghost it-btn-sm"
                    disabled={Boolean(ov?.disabled)}
                    style={{
                      justifyContent: "flex-start",
                      width: "100%",
                      color:
                        act.variant === "danger"
                          ? "var(--color-it-danger)"
                          : undefined,
                    }}
                    onMouseEnter={() => {
                      if (ov?.url) actions.prefetchUrl(ov.url)
                    }}
                    onClick={() => {
                      setOpen(false)
                      void actions.runAction(act, { row: item })
                    }}
                  >
                    {act.icon && renderIcon(act.icon)}
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem" }}
      onClick={(e) => e.stopPropagation()}
    >
      {visibleActions.map((act) => {
        const ov = rowMeta?.actions?.[act.key]
        const label = ov?.label ?? act.label
        const btnClass =
          act.variant === "danger"
            ? act.asButton
              ? "it-btn it-btn-danger it-btn-sm"
              : "it-btn it-btn-ghost it-btn-sm"
            : act.variant === "primary" && act.asButton
              ? "it-btn it-btn-primary it-btn-sm"
              : act.asButton
                ? "it-btn it-btn-sm"
                : "it-btn it-btn-ghost it-btn-sm"
        const dataAttrs: Record<string, string> = {}
        if (act.dataAttributes) {
          for (const [k, v] of Object.entries(act.dataAttributes)) {
            dataAttrs[`data-${k}`] = v
          }
        }
        return (
          <button
            key={act.key}
            type="button"
            className={btnClass}
            disabled={Boolean(ov?.disabled)}
            title={act.tooltip ?? undefined}
            style={{
              color:
                !act.asButton && act.variant === "danger"
                  ? "var(--color-it-danger)"
                  : undefined,
            }}
            onMouseEnter={() => {
              if (ov?.url) actions.prefetchUrl(ov.url)
            }}
            onClick={() => void actions.runAction(act, { row: item })}
            {...dataAttrs}
          >
            {act.icon && renderIcon(act.icon)}
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Cell<T = Record<string, unknown>>({
  item,
  rowKey,
  column,
  rowMeta,
  isNarrow,
  customCell,
}: CellProps<T>) {
  const { actions, editing, table } = useTableContext<T>()

  if (column.type === "action") {
    return (
      <ActionCell
        item={item}
        rowKey={rowKey}
        column={column}
        rowMeta={rowMeta}
        isNarrow={isNarrow}
      />
    )
  }

  const rawValue = readAttr(item, column.attribute)
  const formattedValue =
    rowMeta?.formatted && column.attribute in rowMeta.formatted
      ? rowMeta.formatted[column.attribute]
      : rawValue

  const canEdit =
    Boolean(column.editable) &&
    rowMeta?.editableColumns?.[column.attribute] !== false

  const isEditing =
    canEdit &&
    editing.activeCell?.rowKey === rowKey &&
    editing.activeCell?.attribute === column.attribute

  // Instant editors (checkbox / toggle) render inline directly when editable
  if (
    canEdit &&
    column.editable &&
    (column.editable.editor === "checkbox" || column.editable.editor === "toggle")
  ) {
    return (
      <div onClick={(e) => e.stopPropagation()}>
        <InlineEditor
          rowKey={rowKey}
          attribute={column.attribute}
          editor={column.editable}
          initialValue={rawValue}
        />
      </div>
    )
  }

  if (isEditing && column.editable) {
    return (
      <div onClick={(e) => e.stopPropagation()}>
        <InlineEditor
          rowKey={rowKey}
          attribute={column.attribute}
          editor={column.editable}
          initialValue={rawValue}
        />
      </div>
    )
  }

  const rendererProps: ColumnRendererProps<T> = {
    item,
    column,
    value: rawValue,
    formattedValue,
    rowMeta,
  }

  let content: ReactNode
  if (customCell) {
    content = customCell(rendererProps)
  } else {
    const Registered = getColumnRenderer(column.type)
    if (Registered) {
      content = <Registered {...rendererProps} />
    } else if (column.type === "badge") {
      const key = rawValue !== null && rawValue !== undefined ? String(rawValue) : ""
      const style =
        rowMeta?.badges?.[column.attribute] ?? column.badgeVariants?.[key]
      const variant = style?.variant ?? "default"
      const label = style?.label ?? (formattedValue !== null && formattedValue !== undefined ? String(formattedValue) : "")
      content = label ? (
        <span className={`it-badge it-badge-${variant}`}>
          {style?.icon && renderIcon(style.icon)}
          <span>{label}</span>
        </span>
      ) : null
    } else if (column.type === "boolean") {
      content =
        rawValue === null || rawValue === undefined ? (
          ""
        ) : Boolean(rawValue) ? (
          <span className="it-badge it-badge-success">{table.t("yes")}</span>
        ) : (
          <span className="it-badge it-badge-secondary">{table.t("no")}</span>
        )
    } else if (column.type === "image") {
      const images = rowMeta?.images?.[column.attribute]
      content = images ? (
        <ImageList images={images} />
      ) : typeof rawValue === "string" && rawValue ? (
        <ImageList images={{ url: rawValue }} />
      ) : null
    } else {
      content =
        formattedValue !== null && formattedValue !== undefined
          ? String(formattedValue)
          : ""
    }
  }

  // Attach image/avatar beside value when configured on non-image columns
  const attachedImages =
    column.type !== "image" ? rowMeta?.images?.[column.attribute] : undefined
  if (attachedImages) {
    const first = Array.isArray(attachedImages) ? attachedImages[0] : attachedImages
    const pos = first?.position ?? "start"
    content = (
      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
        {pos === "start" && <ImageList images={attachedImages} />}
        <span>{content}</span>
        {pos === "end" && <ImageList images={attachedImages} />}
      </span>
    )
  }

  // Clickable column URL
  const cellUrl = rowMeta?.cellUrls?.[column.attribute]
  if (cellUrl) {
    content = (
      <a
        href={cellUrl.url}
        style={{ color: "var(--color-it-accent)", textDecoration: "none", fontWeight: 500 }}
        onMouseEnter={() => actions.prefetchUrl(cellUrl)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
          e.preventDefault()
          e.stopPropagation()
          actions.openRowUrl(cellUrl)
        }}
      >
        {content}
      </a>
    )
  }

  if (canEdit) {
    return (
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.375rem",
          maxWidth: "100%",
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          editing.startEdit(rowKey, column.attribute)
        }}
      >
        <span
          style={
            column.truncate
              ? { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
              : undefined
          }
        >
          {content}
        </span>
        <button
          type="button"
          className="it-btn it-btn-ghost it-btn-sm"
          style={{ padding: "0.125rem", opacity: 0.65 }}
          aria-label={`${table.t("edit")} ${column.header}`}
          onClick={(e) => {
            e.stopPropagation()
            editing.startEdit(rowKey, column.attribute)
          }}
        >
          <PencilIcon size={12} />
        </button>
      </div>
    )
  }

  return (
    <div
      style={
        column.truncate
          ? { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
          : column.wrap
            ? { whiteSpace: "normal", wordBreak: "break-word" }
            : { whiteSpace: "nowrap" }
      }
    >
      {content}
    </div>
  )
}
