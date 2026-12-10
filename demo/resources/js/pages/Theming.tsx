import { Table, type TableResource } from "inertia-table-react"
import { useState } from "react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

const THEMES = [
  { id: "", label: "Default Blue", note: "Standard --color-it-* tokens" },
  { id: "theme-emerald", label: "Emerald Rounded", note: "--color-it-accent: emerald, --radius-it: 0.75rem" },
  { id: "theme-amber", label: "Amber Sharp", note: "--color-it-accent: amber, --radius-it: 0.25rem" },
  { id: "theme-compact", label: "Compact Density", note: "--spacing-it-cell-y: 0.3125rem" },
  { id: "theme-comfortable", label: "Comfortable Density", note: "--spacing-it-cell-y: 0.9375rem" },
]

export default function Theming({ users }: { users: TableResource<DemoUser> }) {
  const [themeClass, setThemeClass] = useState("theme-emerald")

  return (
    <DemoLayout
      title="Theming & Density"
      description="Restyle an entire table or individual wrapper using semantic CSS variables (--color-it-*, --radius-it, --spacing-it-cell-*) or drop in inertia-table-react/shadcn.css for instant shadcn/ui parity."
      badges={["CSS Variables", "shadcn.css Bridge", "Light + Dark"]}
      code={{
        react: `/* Scoped CSS variable override */
.theme-emerald {
  --color-it-accent: #059669;
  --color-it-ring: #10b981;
  --radius-it: 0.75rem;
}

<Table resource={users} className="theme-emerald" />`,
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {THEMES.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setThemeClass(t.id)}
            className={`it-btn it-btn-sm ${themeClass === t.id ? "it-btn-primary" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Table resource={users} className={themeClass} />
    </DemoLayout>
  )
}
