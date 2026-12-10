import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

export default function SavedViews({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Saved Views (Bookmarks)"
      description="SQLite-persisted saved views via signed /_table/views: apply pre-seeded bookmarks ('Active Admins', 'High Traffic', 'Unverified Accounts'), create your own view from any filter/sort/column combination, star a default, or delete."
      badges={["SQLite Persisted", "Create / Apply / Star / Delete"]}
      code={{
        rails: `class UsersTable < InertiaTable::Table
  def views
    InertiaTable::Views.make(scope_user: true)
  end
end`,
        react: `<Table resource={users} />`,
      }}
    >
      <div className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        Open the <strong>Views</strong> dropdown to switch between saved bookmarks, or add filters/sorting/column visibility and type a name to save a new bookmark into SQLite.
      </div>
      <Table resource={users} />
    </DemoLayout>
  )
}
