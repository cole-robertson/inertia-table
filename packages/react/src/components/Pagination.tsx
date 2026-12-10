import { useEffect, useRef } from "react"
import { useTableContext } from "../headless/context"
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons"

export function Pagination() {
  const { resource, table, selection } = useTableContext()
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const infiniteConfig = resource.infiniteScroll
  const isInfinite = Boolean(infiniteConfig)
  const infiniteMode =
    typeof infiniteConfig === "object" ? infiniteConfig.mode : "auto"
  const infiniteLabel =
    typeof infiniteConfig === "object" && infiniteConfig.label
      ? infiniteConfig.label
      : table.t("load_more")

  useEffect(() => {
    if (!isInfinite || infiniteMode !== "auto" || !table.hasMorePages) return
    const el = sentinelRef.current
    if (!el || typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          table.loadMore()
        }
      },
      { rootMargin: "200px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isInfinite, infiniteMode, table.hasMorePages, table.loadMore])

  if (!resource.pagination) return null

  if (isInfinite) {
    return (
      <div
        className="it-pagination"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "0.75rem 1rem",
          borderTop: "1px solid var(--color-it-border)",
        }}
      >
        {table.hasMorePages ? (
          infiniteMode === "button" ? (
            <button
              type="button"
              className="it-btn"
              disabled={table.isLoadingMore}
              onClick={table.loadMore}
            >
              {table.isLoadingMore ? table.t("loading") : infiniteLabel}
            </button>
          ) : (
            <div ref={sentinelRef} style={{ fontSize: "0.8125rem", color: "var(--color-it-muted-foreground)" }}>
              {table.isLoadingMore ? table.t("loading") : ""}
            </div>
          )
        ) : (
          <span style={{ fontSize: "0.75rem", color: "var(--color-it-muted-foreground)" }}>
            {resource.results.total !== null && resource.results.total !== undefined
              ? `${table.rows.length} / ${resource.results.total}`
              : `${table.rows.length}`}
          </span>
        )}
      </div>
    )
  }

  const { results } = resource
  const currentPage = results.currentPage ?? table.page
  const lastPage = results.lastPage ?? 1
  const type = resource.paginationType ?? "full"

  return (
    <div className="it-pagination">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.75rem",
          color: "var(--color-it-muted-foreground)",
        }}
      >
        {resource.selectable && (
          <span>
            {selection.selectedCount === 0
              ? table.t("no_rows_selected")
              : results.total
                ? table.t("selected_rows_of_total", {
                    count: selection.selectedCount,
                    total: results.total,
                  })
                : table.t("selected_rows", { count: selection.selectedCount })}
          </span>
        )}
        {!resource.selectable &&
          type === "full" &&
          results.from != null &&
          results.to != null &&
          results.total != null && (
            <span>
              {table.t("showing_results", {
                from: results.from,
                to: results.to,
                total: results.total,
              })}
            </span>
          )}

        {resource.perPageOptions.length > 1 && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem" }}>
            <span>{table.t("rows_per_page")}</span>
            <select
              className="it-input"
              aria-label={table.t("rows_per_page")}
              value={table.perPage}
              onChange={(e) => table.setPerPage(Number(e.target.value))}
              style={{ padding: "0.1875rem 0.375rem", fontSize: "0.8125rem" }}
            >
              {resource.perPageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="it-pagination-controls" style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
        {type === "cursor" ? (
          <>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={!results.prevCursor || table.isNavigating}
              onClick={() => table.goToCursor(results.prevCursor ?? null)}
            >
              <ChevronLeftIcon size={14} />
              <span>{table.t("previous_page")}</span>
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={!results.nextCursor || table.isNavigating}
              onClick={() => table.goToCursor(results.nextCursor ?? null)}
            >
              <span>{table.t("next_page")}</span>
              <ChevronRightIcon size={14} />
            </button>
          </>
        ) : type === "simple" ? (
          <>
            <span style={{ color: "var(--color-it-muted-foreground)", marginInlineEnd: "0.25rem" }}>
              {table.t("page_simple", { current: currentPage })}
            </span>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage <= 1 || table.isNavigating}
              onClick={() => table.goToPage(currentPage - 1)}
            >
              <ChevronLeftIcon size={14} />
              <span>{table.t("previous_page")}</span>
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={!results.hasMore || table.isNavigating}
              onClick={() => table.goToPage(currentPage + 1)}
            >
              <span>{table.t("next_page")}</span>
              <ChevronRightIcon size={14} />
            </button>
          </>
        ) : (
          <>
            <span style={{ color: "var(--color-it-muted-foreground)", marginInlineEnd: "0.25rem" }}>
              {table.t("page_of", { current: currentPage, last: lastPage })}
            </span>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage <= 1 || table.isNavigating}
              aria-label={table.t("first_page")}
              onClick={() => table.goToPage(1)}
            >
              «
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage <= 1 || table.isNavigating}
              aria-label={table.t("previous_page")}
              onClick={() => table.goToPage(currentPage - 1)}
            >
              <ChevronLeftIcon size={14} />
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage >= lastPage || table.isNavigating}
              aria-label={table.t("next_page")}
              onClick={() => table.goToPage(currentPage + 1)}
            >
              <ChevronRightIcon size={14} />
            </button>
            <button
              type="button"
              className="it-btn it-btn-sm"
              disabled={currentPage >= lastPage || table.isNavigating}
              aria-label={table.t("last_page")}
              onClick={() => table.goToPage(lastPage)}
            >
              »
            </button>
          </>
        )}
      </div>
    </div>
  )
}
