import { router } from "@inertiajs/react"
import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

const EXAMPLES = [
  { label: "Active & high traffic", q: "status:active visits:>=1500" },
  { label: "Exclude deleted & blocked", q: "-status:deleted -status:blocked" },
  { label: "Multi-value set + admin", q: "status:active,pending is:admin" },
  { label: "Quoted company + range", q: 'company:"Union Pacific" visits:200..2000' },
  { label: "Trigger invalid diagnostic", q: "unknownkey:123 status:" },
]

export default function PowerSearch({ users }: { users: TableResource<DemoUser> }) {
  const applyExample = (q: string) => {
    router.get("/power-search", { search: q }, { preserveState: true, preserveScroll: true })
  }

  return (
    <DemoLayout
      title="Power Search Syntax"
      description="Tokenized search parser supporting key:value, negation (-status:deleted), comma lists (status:active,pending), numeric/date ranges (visits:200..2000), comparisons (visits:>=1500), boolean shorthand (is:admin), syntax help popover, and live diagnostics."
      badges={["Token Parser", "Negation & Ranges", "Live Diagnostics"]}
      code={{
        rust: `TableBuilder::new("id")
    .search_syntax(true)
    .filters(vec![
        FilterBuilder::set("status", "Status", opts).search_key("status"),
        FilterBuilder::numeric("visit_count", "Visits").search_key("visits"),
        FilterBuilder::boolean("is_admin", "Admin").search_key("admin"),
    ])`,
        rails: `search_syntax(true)
# Filter search keys map directly onto query tokens:
InertiaTable::Filters::NumericFilter.make(:visit_count).search_key(:visits)`,
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-zinc-500">Try a query:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.q}
            type="button"
            onClick={() => applyExample(ex.q)}
            className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs hover:border-blue-400 hover:text-blue-600 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-blue-500"
          >
            <span className="font-medium">{ex.label}:</span>{" "}
            <code className="font-mono text-[11px] text-zinc-500">{ex.q}</code>
          </button>
        ))}
      </div>

      <Table resource={users} />
    </DemoLayout>
  )
}
