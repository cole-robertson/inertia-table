import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

export default function Filtering({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Filtering & Lazy Set Options"
      description="All 5 filter types (Text, Numeric, Set w/ lazy SQLite options, Date w/ presets & nullable is_set/is_not_set, and Boolean) across 19 clauses, rendered as readable filter sentence chips."
      badges={["5 Filter Types", "19 Clauses", "Lazy SQLite Options", "Date Presets"]}
      code={{
        rust: `.filters(vec![
    FilterBuilder::text("name", "Name"),
    FilterBuilder::set("status", "Status", status_options()),
    FilterBuilder::set("company", "Company (lazy)", vec![]).lazy(),
    FilterBuilder::numeric("visit_count", "Visits"),
    FilterBuilder::boolean("is_admin", "Admin"),
    FilterBuilder::date("verified_on", "Verified On").nullable(),
])`,
        rails: `def filters
  [
    InertiaTable::Filters::TextFilter.make(:name),
    InertiaTable::Filters::SetFilter.make(:company).options(lazy: true) { Company.pluck(:name) },
    InertiaTable::Filters::NumericFilter.make(:visit_count),
    InertiaTable::Filters::BooleanFilter.make(:is_admin),
    InertiaTable::Filters::DateFilter.make(:verified_on).nullable
  ]
end`,
      }}
    >
      <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        Click <strong>Filters</strong> above the table and try <strong>Company (lazy)</strong> (fetched on demand from <code className="font-mono">/_table/filter-options</code>) or <strong>Verified On → Unverified</strong> (<code className="font-mono">is_not_set</code>).
      </div>
      <Table resource={users} />
    </DemoLayout>
  )
}
