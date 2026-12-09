import { useEffect, useRef, useState } from "react"
import { useTableContext } from "../headless/context"
import { HelpCircleIcon, SearchIcon, XIcon } from "./Icons"

export function SearchInput() {
  const { resource, table } = useTableContext()
  const [showHelp, setShowHelp] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (resource.searchAutofocus) {
      inputRef.current?.focus()
    }
  }, [resource.searchAutofocus])

  useEffect(() => {
    if (!showHelp) return
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setShowHelp(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [showHelp])

  if (resource.search.length === 0) return null

  const syntax = resource.searchSyntax
  const diagnostics =
    (syntax?.diagnostics?.length ? syntax.diagnostics : table.parsedSearch.diagnostics) ?? []

  return (
    <div
      ref={containerRef}
      className="it-search-wrapper"
      style={{ position: "relative", minWidth: "15rem", flex: "1 1 16rem", maxWidth: "24rem" }}
    >
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <span
          style={{
            position: "absolute",
            insetInlineStart: "0.625rem",
            color: "var(--color-it-muted-foreground)",
            pointerEvents: "none",
            display: "flex",
          }}
        >
          <SearchIcon size={14} />
        </span>
        <input
          ref={inputRef}
          type="search"
          className="it-input"
          value={table.search}
          onChange={(e) => table.setSearch(e.target.value)}
          placeholder={table.t("search_placeholder")}
          aria-label={table.t("search_placeholder")}
          style={{
            width: "100%",
            paddingInlineStart: "2rem",
            paddingInlineEnd: syntax?.enabled && syntax.help !== false ? "3.25rem" : "1.75rem",
          }}
        />
        <div
          style={{
            position: "absolute",
            insetInlineEnd: "0.375rem",
            display: "flex",
            alignItems: "center",
            gap: "0.125rem",
          }}
        >
          {table.search.length > 0 && (
            <button
              type="button"
              className="it-btn it-btn-ghost it-btn-sm"
              style={{ padding: "0.1875rem" }}
              onClick={table.clearSearch}
              aria-label={table.t("search_clear")}
              title={table.t("search_clear")}
            >
              <XIcon size={13} />
            </button>
          )}
          {syntax?.enabled && syntax.help !== false && (
            <button
              type="button"
              className="it-btn it-btn-ghost it-btn-sm"
              style={{ padding: "0.1875rem" }}
              onClick={() => setShowHelp((v) => !v)}
              aria-label={table.t("search_syntax_help")}
              title={table.t("search_syntax_help")}
            >
              <HelpCircleIcon size={14} />
            </button>
          )}
        </div>
      </div>

      {diagnostics.length > 0 && (
        <div
          role="alert"
          style={{
            marginTop: "0.25rem",
            fontSize: "0.75rem",
            color: "var(--color-it-danger)",
          }}
        >
          {diagnostics.join(" · ")}
        </div>
      )}

      {showHelp && syntax?.enabled && (
        <div className="it-popover it-popover-start" style={{ minWidth: "18rem" }}>
          <div style={{ fontWeight: 600, fontSize: "0.75rem", marginBottom: "0.375rem" }}>
            {table.t("search_syntax_help")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem", fontSize: "0.75rem" }}>
            {syntax.keys.map((k) => (
              <div
                key={k.key}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  alignItems: "baseline",
                }}
              >
                <button
                  type="button"
                  className="it-btn it-btn-ghost it-btn-sm"
                  style={{ padding: "0.125rem 0.25rem", fontFamily: "monospace" }}
                  onClick={() => {
                    const next = table.search.trim()
                      ? `${table.search.trim()} ${k.key}:`
                      : `${k.key}:`
                    table.setSearch(next)
                    setShowHelp(false)
                    inputRef.current?.focus()
                  }}
                >
                  {k.key}:
                </button>
                <span style={{ color: "var(--color-it-muted-foreground)", textAlign: "end" }}>
                  {k.examples?.[0] ?? k.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
