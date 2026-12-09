import type { RowUrl, TableEmptyState } from "../core/types"
import { InboxIcon, renderIcon } from "./Icons"

export interface EmptyStateProps {
  emptyState: TableEmptyState
  onAction: (url: RowUrl) => void
}

export function EmptyState({ emptyState, onAction }: EmptyStateProps) {
  const dataAttrs: Record<string, string> = {}
  if (emptyState.dataAttributes) {
    for (const [k, v] of Object.entries(emptyState.dataAttributes)) {
      dataAttrs[`data-${k}`] = v
    }
  }

  return (
    <div
      className="it-empty-state"
      style={{
        padding: "3rem 1.5rem",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.75rem",
      }}
      {...dataAttrs}
    >
      {emptyState.icon !== false && (
        <div
          style={{
            width: "2.75rem",
            height: "2.75rem",
            borderRadius: "9999px",
            background: "var(--color-it-muted-strong)",
            color: "var(--color-it-muted-foreground)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {typeof emptyState.icon === "string"
            ? (renderIcon(emptyState.icon) ?? <InboxIcon size={20} />)
            : <InboxIcon size={20} />}
        </div>
      )}

      <div>
        <div
          style={{
            fontWeight: 600,
            fontSize: "0.9375rem",
            color: "var(--color-it-strong-foreground)",
          }}
        >
          {emptyState.title}
        </div>
        {emptyState.message && (
          <p
            style={{
              marginTop: "0.25rem",
              fontSize: "0.8125rem",
              color: "var(--color-it-muted-foreground)",
              maxWidth: "28rem",
            }}
          >
            {emptyState.message}
          </p>
        )}
      </div>

      {emptyState.actions && emptyState.actions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.25rem" }}>
          {emptyState.actions.map((act, idx) => {
            const btnClass =
              act.variant === "primary" || act.variant === "info"
                ? "it-btn it-btn-primary"
                : act.variant === "danger"
                  ? "it-btn it-btn-danger"
                  : "it-btn"
            return (
              <button
                key={`${act.label}-${idx}`}
                type="button"
                className={`${btnClass} ${act.className ?? ""}`.trim()}
                onClick={() =>
                  onAction({
                    url: act.url,
                    modal: act.modal,
                  })
                }
              >
                {act.icon && renderIcon(act.icon)}
                <span>{act.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
