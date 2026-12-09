import { useEffect, useState } from "react"
import { useTableContext } from "../headless/context"

export function ActionModal() {
  const { resource, table, actions } = useTableContext()
  const pending = actions.confirmingAction
  const [formData, setFormData] = useState<Record<string, unknown>>({})

  useEffect(() => {
    if (!pending) return
    const defaults: Record<string, unknown> = {}
    for (const field of pending.action.fields ?? []) {
      defaults[field.name] =
        field.defaultValue ?? (field.type === "checkbox" ? false : "")
    }
    setFormData(defaults)
  }, [pending])

  if (!pending) return null

  const rowOverride = pending.rowKey
    ? resource.rowMeta[pending.rowKey]?.actions?.[pending.action.key]
    : undefined
  const confirm = rowOverride?.confirm ?? pending.action.confirm
  const fields = pending.action.fields ?? []

  const title = confirm?.title ?? pending.action.label
  const message = confirm?.message ?? ""
  const confirmButton = confirm?.confirmButton ?? pending.action.label ?? table.t("confirm")
  const cancelButton = confirm?.cancelButton ?? table.t("cancel")

  return (
    <div
      className="it-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="it-action-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) actions.closeConfirm()
      }}
    >
      <div className="it-modal">
        <h3
          id="it-action-modal-title"
          style={{
            margin: 0,
            fontSize: "1rem",
            fontWeight: 600,
            color: "var(--color-it-strong-foreground)",
          }}
        >
          {title}
        </h3>

        {message && (
          <p
            style={{
              marginTop: "0.5rem",
              fontSize: "0.875rem",
              color: "var(--color-it-secondary-foreground)",
            }}
          >
            {message}
          </p>
        )}

        {actions.actionErrors._form && (
          <div
            role="alert"
            style={{
              marginTop: "0.75rem",
              padding: "0.5rem 0.75rem",
              borderRadius: "0.375rem",
              background: "var(--color-it-danger-subtle)",
              color: "var(--color-it-danger)",
              fontSize: "0.8125rem",
            }}
          >
            {actions.actionErrors._form}
          </div>
        )}

        {fields.length > 0 && (
          <div
            style={{
              marginTop: "0.875rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
            }}
          >
            {fields.map((field) => {
              const error = actions.actionErrors[field.name]
              const val = formData[field.name]
              return (
                <div key={field.name} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  {field.type !== "checkbox" && (
                    <label
                      htmlFor={`it-field-${field.name}`}
                      style={{ fontSize: "0.8125rem", fontWeight: 500 }}
                    >
                      {field.label}
                      {field.required && <span style={{ color: "var(--color-it-danger)" }}> *</span>}
                    </label>
                  )}

                  {field.type === "textarea" ? (
                    <textarea
                      id={`it-field-${field.name}`}
                      className="it-input"
                      rows={3}
                      required={field.required}
                      placeholder={field.placeholder ?? undefined}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={`it-field-${field.name}`}
                      className="it-input"
                      required={field.required}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                    >
                      <option value="">{field.placeholder ?? "Select..."}</option>
                      {(field.options ?? []).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "checkbox" ? (
                    <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8125rem" }}>
                      <input
                        id={`it-field-${field.name}`}
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, [field.name]: e.target.checked }))
                        }
                      />
                      <span>{field.label}</span>
                    </label>
                  ) : (
                    <input
                      id={`it-field-${field.name}`}
                      type={field.type}
                      className="it-input"
                      required={field.required}
                      placeholder={field.placeholder ?? undefined}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          [field.name]:
                            field.type === "number" && e.target.value !== ""
                              ? Number(e.target.value)
                              : e.target.value,
                        }))
                      }
                    />
                  )}

                  {error && (
                    <span style={{ fontSize: "0.75rem", color: "var(--color-it-danger)" }}>
                      {error}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div
          style={{
            marginTop: "1.25rem",
            display: "flex",
            justifyContent: "flex-end",
            gap: "0.5rem",
          }}
        >
          <button
            type="button"
            className="it-btn"
            disabled={actions.isPerformingAction}
            onClick={actions.closeConfirm}
          >
            {cancelButton}
          </button>
          <button
            type="button"
            className={`it-btn ${
              pending.action.variant === "danger" ? "it-btn-danger" : "it-btn-primary"
            }`}
            disabled={actions.isPerformingAction}
            onClick={() => void actions.submitConfirmed(formData)}
          >
            {actions.isPerformingAction ? table.t("loading") : confirmButton}
          </button>
        </div>
      </div>
    </div>
  )
}
