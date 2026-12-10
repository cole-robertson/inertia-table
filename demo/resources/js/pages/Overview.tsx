import { Table, type TableResource } from "inertia-table-react"
import { DemoLayout } from "@/layouts/DemoLayout"
import type { DemoUser } from "@/types"

export default function Overview({ users }: { users: TableResource<DemoUser> }) {
  return (
    <DemoLayout
      title="Overview"
      description="Complete table powered by SQLite + laravel-table + inertia-table-react: Power Search, multi-sort (Shift+click), lazy filters, avatars, badges, expandable details, saved views, bulk actions w/ Action Forms, formula-safe exports, and footer aggregates."
      badges={["96 SQLite rows", "Shift+Click Multi-Sort", "Live Mutations"]}
      code={{
        rust: `TableBuilder::new("id")
    .prop_name("users")
    .default_sort("name")
    .sticky_header(true)
    .reorderable_columns(true)
    .resizable_columns(true)
    .search_syntax(true)
    .expandable(true)
    .columns(vec![
        ColumnBuilder::numeric("id", "ID").sortable().sticky().aggregate("count", "filtered"),
        ColumnBuilder::text("name", "Name").sortable().searchable(),
        ColumnBuilder::badge("status", "Status").sortable().sort_using_priority(&["active", "pending", "inactive", "blocked", "deleted"]),
        ColumnBuilder::numeric("visit_count", "Visits").sortable().aggregate("sum", "filtered"),
        ColumnBuilder::action(),
    ])
    .execute_sql(&conn, "users", cols, query, Some("/"), user_json, user_row_meta).await?`,
        rails: `class UsersTable < InertiaTable::Table
  def resource = User.includes(:company)
  def default_sort = "name"

  def columns
    [
      InertiaTable::Columns::NumericColumn.make(:id, "ID", sortable: true).sticky.aggregate(:count),
      InertiaTable::Columns::TextColumn.make(:name, sortable: true, searchable: true),
      InertiaTable::Columns::BadgeColumn.make(:status, sortable: true).sort_using_priority(%w[active pending blocked]),
      InertiaTable::Columns::NumericColumn.make(:visit_count, "Visits", sortable: true).aggregate(:sum),
      InertiaTable::Columns::ActionColumn.make
    ]
  end
end`,
        react: `import { Table, type TableResource } from "inertia-table-react"

export default function Overview({ users }: { users: TableResource<DemoUser> }) {
  return <Table resource={users} />
}`,
      }}
    >
      <Table
        resource={users}
        cell={{
          name: ({ item }) => (
            <div className="flex items-center gap-2.5">
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                style={{ background: item.avatar_bg }}
              >
                {item.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="font-medium">{item.name}</span>
            </div>
          ),
        }}
      />
    </DemoLayout>
  )
}
