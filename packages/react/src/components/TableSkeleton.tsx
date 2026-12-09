export interface TableSkeletonProps {
  columns?: number
  rows?: number
  showTopbar?: boolean
  className?: string
}

export function TableSkeleton({
  columns = 5,
  rows = 8,
  showTopbar = true,
  className = "",
}: TableSkeletonProps) {
  return (
    <div
      className={`it-root ${className}`.trim()}
      role="status"
      aria-label="Loading table"
    >
      {showTopbar && (
        <div className="it-topbar">
          <div className="it-skeleton-bar" style={{ width: "16rem", height: "2rem" }} />
          <div className="it-topbar-group">
            <div className="it-skeleton-bar" style={{ width: "5rem", height: "2rem" }} />
            <div className="it-skeleton-bar" style={{ width: "5rem", height: "2rem" }} />
          </div>
        </div>
      )}
      <div className="it-card">
        <div className="it-scroll-wrap">
          <table className="it-table">
            <thead className="it-thead">
              <tr>
                {Array.from({ length: columns }).map((_, c) => (
                  <th key={c}>
                    <div
                      className="it-skeleton-bar"
                      style={{ width: `${55 + ((c * 17) % 35)}%`, height: "0.875rem" }}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="it-tbody">
              {Array.from({ length: rows }).map((_, r) => (
                <tr key={r}>
                  {Array.from({ length: columns }).map((_, c) => (
                    <td key={c}>
                      <div
                        className="it-skeleton-bar"
                        style={{
                          width: `${45 + (((r + c) * 23) % 45)}%`,
                          height: "0.875rem",
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
