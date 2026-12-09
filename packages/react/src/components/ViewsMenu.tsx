import { useEffect, useRef, useState } from "react"
import { useTableContext } from "../headless/context"
import { BookmarkIcon, StarIcon, TrashIcon } from "./Icons"

export function ViewsMenu() {
  const { resource, table, views } = useTableContext()
  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [makeDefault, setMakeDefault] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  if (!views.enabled) return null

  const allowCreate = resource.views?.allowCreate !== false
  const allowDelete = resource.views?.allowDelete !== false
  const allowDefault = resource.views?.allowDefault !== false

  const handleSave = async () => {
    if (!newName.trim()) return
    await views.saveView(newName.trim(), makeDefault)
    setNewName("")
    setMakeDefault(false)
  }

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="it-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <BookmarkIcon size={14} />
        <span>{views.activeView?.name ?? table.t("views")}</span>
      </button>

      {open && (
        <div className="it-popover" style={{ minWidth: "17rem", padding: "0.625rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {views.items.length === 0 ? (
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--color-it-muted-foreground)",
                  padding: "0.375rem 0.25rem",
                }}
              >
                {table.t("no_views")}
              </div>
            ) : (
              views.items.map((v) => {
                const isActive = views.activeView?.id === v.id
                return (
                  <div
                    key={String(v.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.25rem",
                    }}
                  >
                    <button
                      type="button"
                      className="it-btn it-btn-ghost it-btn-sm"
                      style={{
                        flex: 1,
                        justifyContent: "flex-start",
                        fontWeight: isActive ? 600 : 400,
                      }}
                      onClick={() => {
                        views.applyView(v)
                        setOpen(false)
                      }}
                    >
                      <span>{v.name}</span>
                    </button>
                    {allowDefault && (
                      <button
                        type="button"
                        className="it-btn it-btn-ghost it-btn-sm"
                        style={{
                          padding: "0.1875rem",
                          color: v.isDefault
                            ? "var(--color-it-warning)"
                            : "var(--color-it-muted-foreground)",
                        }}
                        title={table.t("set_as_default")}
                        onClick={() => void views.updateView(v.id, { isDefault: !v.isDefault })}
                      >
                        <StarIcon size={13} />
                      </button>
                    )}
                    {allowDelete && (
                      <button
                        type="button"
                        className="it-btn it-btn-ghost it-btn-sm"
                        style={{
                          padding: "0.1875rem",
                          color: "var(--color-it-muted-foreground)",
                        }}
                        title={table.t("delete_view")}
                        onClick={() => void views.deleteView(v.id)}
                      >
                        <TrashIcon size={13} />
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {allowCreate && (
            <div
              style={{
                borderTop: "1px solid var(--color-it-border)",
                marginTop: "0.5rem",
                paddingTop: "0.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.375rem",
              }}
            >
              <input
                type="text"
                className="it-input"
                placeholder={table.t("view_name_placeholder")}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSave()
                }}
              />
              {allowDefault && (
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.375rem",
                    fontSize: "0.75rem",
                    color: "var(--color-it-muted-foreground)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={makeDefault}
                    onChange={(e) => setMakeDefault(e.target.checked)}
                  />
                  <span>{table.t("set_as_default")}</span>
                </label>
              )}
              <button
                type="button"
                className="it-btn it-btn-primary it-btn-sm"
                disabled={views.isSavingView || !newName.trim()}
                onClick={() => void handleSave()}
              >
                {table.t("save_view")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
