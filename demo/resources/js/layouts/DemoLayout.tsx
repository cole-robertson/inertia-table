import { Head, Link, router, usePage } from "@inertiajs/react"
import { registerModalVisitor } from "inertia-table-react"
import {
  Bookmark,
  Code2,
  Columns3,
  Filter,
  Globe,
  Layers,
  LayoutGrid,
  Menu,
  Monitor,
  Moon,
  Package,
  Palette,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table2,
  X,
  Zap,
} from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"
import type { DemoUser } from "@/types"

interface NavItem {
  href: string
  label: string
  icon: ReactNode
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "GETTING STARTED",
    items: [{ href: "/", label: "Overview", icon: <Table2 className="size-4" /> }],
  },
  {
    title: "LAYOUT",
    items: [
      { href: "/wide-and-sticky", label: "Wide & Sticky", icon: <Columns3 className="size-4" /> },
      { href: "/multiple-tables", label: "Multiple & Deferred", icon: <Layers className="size-4" /> },
    ],
  },
  {
    title: "DATA",
    items: [
      { href: "/filtering", label: "Filtering & Lazy Sets", icon: <Filter className="size-4" /> },
      { href: "/power-search", label: "Power Search", icon: <Search className="size-4" /> },
      { href: "/orders", label: "Orders, Expand & Exports", icon: <Package className="size-4" /> },
    ],
  },
  {
    title: "INTERACTION",
    items: [
      { href: "/actions", label: "Actions & Forms", icon: <Zap className="size-4" /> },
      { href: "/inline-editing", label: "Inline Editing", icon: <Pencil className="size-4" /> },
      { href: "/saved-views", label: "Saved Views", icon: <Bookmark className="size-4" /> },
    ],
  },
  {
    title: "CUSTOMIZATION",
    items: [
      { href: "/translations", label: "Translations & RTL", icon: <Globe className="size-4" /> },
      { href: "/theming", label: "Theming & Density", icon: <Palette className="size-4" /> },
      { href: "/slots", label: "Slots & Shared State", icon: <SlidersHorizontal className="size-4" /> },
      { href: "/renderers", label: "Custom Renderers", icon: <Sparkles className="size-4" /> },
      { href: "/catalog", label: "Headless Catalog", icon: <LayoutGrid className="size-4" /> },
    ],
  },
]

export interface CodeSnippets {
  rust?: string
  rails?: string
  react?: string
}

export interface DemoLayoutProps {
  title: string
  description: string
  badges?: string[]
  code?: CodeSnippets
  children: ReactNode
}

type ThemePref = "light" | "dark" | "system"

export function DemoLayout({
  title,
  description,
  code,
  children,
}: DemoLayoutProps) {
  const { url } = usePage()
  const currentPath = url.split("?")[0] || "/"
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [codeTab, setCodeTab] = useState<"rust" | "rails" | "react">("rust")
  const [theme, setTheme] = useState<ThemePref>(() => {
    if (typeof window === "undefined") return "system"
    try {
      const saved = localStorage.getItem("it-demo-theme")
      if (saved === "light" || saved === "dark" || saved === "system") return saved
    } catch {
      // ignore
    }
    return "system"
  })
  const [inspectedUser, setInspectedUser] = useState<DemoUser | null>(null)
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    registerModalVisitor((_targetUrl, opts) => {
      const user = (opts as { user?: DemoUser } | undefined)?.user
      if (user) {
        setInspectedUser(user)
      }
    })
    return () => registerModalVisitor(null)
  }, [])

  const applyTheme = (next: ThemePref) => {
    setTheme(next)
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    const isDark = next === "dark" || (next === "system" && prefersDark)
    document.documentElement.classList.toggle("dark", isDark)
    document.documentElement.style.colorScheme = isDark ? "dark" : "light"
    try {
      localStorage.setItem("it-demo-theme", next)
    } catch {
      // ignore
    }
  }

  const resetDemo = () => {
    setResetting(true)
    router.post(
      "/demo/reset",
      {},
      {
        onFinish: () => setResetting(false),
      },
    )
  }

  return (
    <>
      <Head title={`${title} · Inertia Table Demo`} />
      <div className="min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        {/* Mobile slim sticky navbar (48px) — matches reference demo */}
        <div className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="-ml-1.5 rounded-md p-1.5 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </button>
            <Link href="/" className="text-sm font-semibold tracking-tight">
              Inertia Table
            </Link>
          </div>
          <span className="text-[11px] text-zinc-400">Open Source</span>
        </div>

        {/* Mobile drawer backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Fixed desktop sidebar / slide-in mobile drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-zinc-200 bg-zinc-50/95 transition-transform lg:translate-x-0 dark:border-zinc-800 dark:bg-zinc-900 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-4">
            <Link href="/" className="block">
              <div className="text-base font-bold tracking-tight">
                inertia<span className="text-blue-600">Table</span>
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                MIT · React + Rails + Rust
              </div>
            </Link>
            <button
              type="button"
              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-200/70 lg:hidden dark:hover:bg-zinc-800"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
            {NAV_GROUPS.map((group) => (
              <div key={group.title}>
                <div className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = currentPath === item.href
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                          active
                            ? "bg-white text-blue-600 shadow-xs ring-1 ring-zinc-200/80 dark:bg-zinc-800 dark:text-blue-400 dark:ring-zinc-700"
                            : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="space-y-2.5 border-t border-zinc-200 p-3 dark:border-zinc-800">
            <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-zinc-200/70 p-0.5 dark:bg-zinc-800">
              {(
                [
                  { id: "light", label: "Light", icon: <Sun className="size-3" /> },
                  { id: "dark", label: "Dark", icon: <Moon className="size-3" /> },
                  { id: "system", label: "System", icon: <Monitor className="size-3" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyTheme(opt.id)}
                  className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
                    theme === opt.id
                      ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-700 dark:text-white"
                      : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400"
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={resetting}
              onClick={resetDemo}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <RotateCcw className="size-3" />
              {resetting ? "Resetting DB..." : "Reset demo data"}
            </button>
          </div>
        </aside>

        {/* Main Content — natural document scroll (no nested scroll traps) */}
        <main className="lg:pl-64">
          <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            {/* Scrollable page header (never consumes sticky vertical height on mobile!) */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
                {code && (
                  <button
                    type="button"
                    onClick={() => setShowCode((v) => !v)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Code2 className="size-3.5" />
                    {showCode ? "Hide code" : "Show code"}
                  </button>
                )}
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {description}
              </p>
            </div>

            {showCode && code && (
              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
                  <div className="flex gap-1">
                    {(["rust", "rails", "react"] as const)
                      .filter((k) => Boolean(code[k]))
                      .map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setCodeTab(tab)}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            codeTab === tab
                              ? "bg-blue-600 text-white"
                              : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          {tab === "rust"
                            ? "Laravel Rust"
                            : tab === "rails"
                              ? "Rails (inertia_table)"
                              : "React"}
                        </button>
                      ))}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    Shared Protocol v1
                  </span>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
                  <code>{code[codeTab] ?? code.rust ?? code.react}</code>
                </pre>
              </div>
            )}

            {children}

            <p className="pt-2 text-center text-xs text-zinc-400">
              Open-source MIT demo backed by SQLite — feel free to edit, filter, save views, or run any action.
            </p>
          </div>
        </main>
      </div>

      {/* Live Inertia Modal visitor preview */}
      {inspectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setInspectedUser(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex size-10 items-center justify-center rounded-full text-sm font-semibold text-white"
                  style={{ background: inspectedUser.avatar_bg }}
                >
                  {inspectedUser.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-semibold">{inspectedUser.name}</h2>
                  <p className="text-xs text-zinc-500">{inspectedUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => setInspectedUser(null)}
              >
                <X className="size-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
              <div>
                <dt className="text-zinc-500">Company</dt>
                <dd className="mt-0.5 font-medium">{inspectedUser.company}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Department</dt>
                <dd className="mt-0.5 font-medium">{inspectedUser.department}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Role / Status</dt>
                <dd className="mt-0.5 font-medium capitalize">
                  {inspectedUser.role} · {inspectedUser.status}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Location</dt>
                <dd className="mt-0.5 font-medium">
                  {inspectedUser.city}, {inspectedUser.country}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-zinc-500">Bio</dt>
                <dd className="mt-0.5 text-zinc-700 dark:text-zinc-300">
                  {inspectedUser.bio}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                className="it-btn it-btn-primary"
                onClick={() => setInspectedUser(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
