import { useEffect, useRef, useState } from "react"
import type { ColumnEditor } from "../core/types"
import { useTableContext } from "../headless/context"
import { CheckIcon, XIcon } from "./Icons"

export interface InlineEditorProps {
  rowKey: string
  attribute: string
  editor: ColumnEditor
  initialValue: unknown
}

export function InlineEditor({
  rowKey,
  attribute,
  editor,
  initialValue,
}: InlineEditorProps) {
  const { editing, table } = useTableContext()
  const [draft, setDraft] = useState<unknown>(initialValue ?? "")
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(
    null,
  )

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const saving = editing.isSaving(rowKey, attribute)
  const error = editing.getError(rowKey, attribute)

  const commit = async (val: unknown = draft) => {
    const normalized =
      editor.editor === "number" && val !== "" && val !== null
        ? Number(val)
        : val
    await editing.saveEdit(rowKey, attribute, normalized)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault()
      editing.cancelEdit()
    } else if (e.key === "Enter" && editor.editor !== "textarea") {
      e.preventDefault()
      void commit()
    }
  }

  if (editor.editor === "checkbox" || editor.editor === "toggle") {
    const checked = Boolean(initialValue)
    return (
      <div style={{ display: "inline-flex", flexDirection: "column", gap: "0.25rem" }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={checked}
            disabled={saving}
            onChange={(e) => void commit(e.target.checked)}
          />
          {editor.editor === "toggle" && (
            <span style={{ fontSize: "0.75rem" }}>
              {checked ? table.t("yes") : table.t("no")}
            </span>
          )}
        </label>
        {error && (
          <span style={{ fontSize: "0.75rem", color: "var(--color-it-danger)" }}>
            {error}
          </span>
        )}
      </div>
    )
  }

  if (editor.editor === "multiselect") {
    const selected = Array.isArray(draft)
      ? draft.map(String)
      : draft
        ? [String(draft)]
        : []
    const options = editor.options ?? []

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem", minWidth: "11rem" }}>
        <div
          style={{
            maxHeight: "9rem",
            overflowY: "auto",
            border: "1px solid var(--color-it-border)",
            borderRadius: "0.375rem",
            padding: "0.375rem",
            background: "var(--color-it-input)",
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
          }}
        >
          {options.map((opt) => {
            const isChecked = selected.includes(opt.value)
            return (
              <label
                key={opt.value}
                style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.75rem" }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {
                    const next = isChecked
                      ? selected.filter((v) => v !== opt.value)
                      : [...selected, opt.value]
                    setDraft(next)
                  }}
                />
                <span>{opt.label}</span>
              </label>
            )
          })}
        </div>
        <div style={{ display: "flex", gap: "0.25rem" }}>
          <button
            type="button"
            className="it-btn it-btn-primary it-btn-sm"
            disabled={saving}
            onClick={() => void commit(selected)}
          >
            <CheckIcon size={12} />
            <span>{table.t("save")}</span>
          </button>
          <button
            type="button"
            className="it-btn it-btn-sm"
            disabled={saving}
            onClick={editing.cancelEdit}
          >
            <XIcon size={12} />
          </button>
        </div>
        {error && (
          <span style={{ fontSize: "0.75rem", color: "var(--color-it-danger)" }}>
            {error}
          </span>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
        {editor.editor === "textarea" ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement | null>}
            className="it-input"
            rows={2}
            disabled={saving}
            value={String(draft ?? "")}
            placeholder={editor.placeholder ?? undefined}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{ width: "100%", minWidth: "10rem" }}
          />
        ) : editor.editor === "dropdown" ? (
          <select
            ref={inputRef as React.RefObject<HTMLSelectElement | null>}
            className="it-input"
            disabled={saving}
            value={String(draft ?? "")}
            onChange={(e) => {
              setDraft(e.target.value)
              void commit(e.target.value)
            }}
            onKeyDown={handleKeyDown}
          >
            {!editor.required && <option value="">—</option>}
            {(editor.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement | null>}
            type={
              editor.editor === "datetime"
                ? "datetime-local"
                : editor.editor === "number"
                  ? "number"
                  : editor.editor
            }
            className="it-input"
            disabled={saving}
            value={String(draft ?? "")}
            step={editor.step ?? undefined}
            min={editor.min ?? undefined}
            max={editor.max ?? undefined}
            placeholder={editor.placeholder ?? undefined}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{ width: "100%", minWidth: "7rem" }}
          />
        )}

        <button
          type="button"
          className="it-btn it-btn-primary it-btn-sm"
          style={{ padding: "0.25rem" }}
          disabled={saving}
          aria-label={table.t("save")}
          onClick={() => void commit()}
        >
          <CheckIcon size={13} />
        </button>
        <button
          type="button"
          className="it-btn it-btn-ghost it-btn-sm"
          style={{ padding: "0.25rem" }}
          disabled={saving}
          aria-label={table.t("cancel")}
          onClick={editing.cancelEdit}
        >
          <XIcon size={13} />
        </button>
      </div>
      {error && (
        <span style={{ fontSize: "0.75rem", color: "var(--color-it-danger)" }}>
          {error}
        </span>
      )}
    </div>
  )
}
