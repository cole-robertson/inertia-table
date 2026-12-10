import { Table, TableSkeleton, type TableResource } from "inertia-table-react"
import { useState } from "react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoCron, DemoDaemon } from "@/types"

export default function MultipleTables({
  crons,
  daemons,
  empty_table,
}: {
  crons: TableResource<DemoCron>
  daemons: TableResource<DemoDaemon>
  empty_table: TableResource<Record<string, unknown>>
}) {
  const [simulateDeferred, setSimulateDeferred] = useState(false)

  return (
    <DemoLayout
      title="Multiple Tables, Deferred & Empty State"
      description="Two independent named tables on one page with namespaced URL state (?crons[sort]=...&daemons[page]=...), plus a TableSkeleton preview for Inertia deferred props and a customizable Empty State."
      badges={["?crons[...] & ?daemons[...]", "TableSkeleton", "EmptyState CTA"]}
      code={{
        rust: `let crons = TableBuilder::new("id").as_name("crons").prop_name("crons")...
let daemons = TableBuilder::new("id").as_name("daemons").prop_name("daemons")...
Ok(inertia::render("MultipleTables", props! { crons, daemons }))`,
        rails: `render inertia: "MultipleTables", props: {
  crons: CronsTable.make.as(:crons).prop_name(:crons).to_inertia_prop(request:),
  daemons: DaemonsTable.make.as(:daemons).prop_name(:daemons).to_inertia_prop(request:)
}`,
        react: `import { Table, TableSkeleton } from "inertia-table-react"

<Table resource={crons} />
<Table resource={daemons} />
{/* Deferred fallback: */}
<TableSkeleton columns={5} rows={5} />`,
      }}
    >
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Scheduled Crons (`as_name("crons")`)</h2>
          <button
            type="button"
            className="it-btn it-btn-sm"
            onClick={() => setSimulateDeferred((v) => !v)}
          >
            {simulateDeferred ? "Show loaded table" : "Preview Deferred <TableSkeleton />"}
          </button>
        </div>
        {simulateDeferred ? (
          <TableSkeleton columns={6} rows={5} />
        ) : (
          <Table resource={crons} />
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Background Daemons (`as_name("daemons")`)</h2>
        <Table resource={daemons} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Empty State with Action CTA</h2>
        <Table resource={empty_table} />
      </section>
    </DemoLayout>
  )
}
