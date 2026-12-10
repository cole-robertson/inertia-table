import { act, cleanup, render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/core/agent"
import type { TableResource } from "inertia-table-react/headless"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { UiSdkTable, type TableDescription } from "../src/index"

interface UserRow {
  id: number
  name: string
  email: string
  status: string
}

const FIXTURE: TableResource<UserRow> = {
  version: 1,
  name: "default",
  primaryKey: "id",
  propName: "users",
  reloadProps: [],
  columns: [
    {
      attribute: "id",
      header: "ID",
      type: "numeric",
      sortable: true,
      searchable: false,
      toggleable: false,
      visible: true,
      alignment: "right",
      sticky: true,
      stickable: true,
    },
    {
      attribute: "name",
      header: "Full Name",
      type: "text",
      sortable: true,
      searchable: true,
      toggleable: true,
      visible: true,
      alignment: "left",
    },
    {
      attribute: "email",
      header: "Email",
      type: "text",
      sortable: true,
      searchable: true,
      toggleable: true,
      visible: true,
      alignment: "left",
    },
    {
      attribute: "status",
      header: "Status",
      type: "badge",
      sortable: true,
      searchable: false,
      toggleable: true,
      visible: true,
      alignment: "left",
    },
  ],
  filters: [
    {
      attribute: "status",
      label: "Status",
      type: "set",
      clauses: ["in", "not_in"],
      defaultClause: "in",
      options: [
        { value: "active", label: "Active" },
        { value: "blocked", label: "Blocked" },
      ],
      searchKey: "status",
    },
  ],
  actions: [
    {
      key: "deactivate",
      label: "Deactivate",
      type: "action",
      asRowAction: true,
      asBulkAction: true,
      variant: "danger",
      refresh: true,
    },
  ],
  exports: [
    {
      key: "csv",
      label: "Export CSV",
      format: "csv",
      filename: "users.csv",
    },
  ],
  views: {
    enabled: true,
    items: [
      {
        id: "active-only",
        name: "Active Users",
        state: {
          filters: [{ attribute: "status", clause: "in", value: ["active"] }],
        },
      },
    ],
  },
  emptyState: null,
  results: {
    data: [
      { id: 1, name: "Ada Lovelace", email: "ada@example.com", status: "active" },
      { id: 2, name: "Grace Hopper", email: "grace@example.com", status: "blocked" },
    ],
    currentPage: 1,
    lastPage: 3,
    perPage: 15,
    total: 42,
    from: 1,
    to: 2,
    hasMore: true,
    path: "/users",
  },
  aggregates: {},
  state: {
    search: "",
    sort: [{ attribute: "name", direction: "asc" }],
    filters: [{ attribute: "status", clause: "in", value: ["active"] }],
    columns: ["id", "name", "email", "status"],
    page: 1,
    perPage: 15,
  },
  defaults: {
    sort: [{ attribute: "name", direction: "asc" }],
    columns: ["id", "name", "email", "status"],
    perPage: 15,
    filters: [],
  },
  search: ["name", "email"],
  searchSyntax: { enabled: true, help: true, keys: [] },
  multiSort: true,
  pagination: true,
  paginationType: "full",
  perPageOptions: [15, 30, 50],
  scrollPositionAfterPageChange: "topOfTable",
  stickyHeader: false,
  reorderableColumns: true,
  resizableColumns: false,
  expandable: true,
  selectable: true,
  bulkSelectionType: "all",
  endpoints: {
    action: "/_table/action?token=signed",
  },
  rowMeta: {
    "1": { expandable: true, selectable: true },
    "2": { expandable: true, selectable: true },
  },
}

let shimStyle: HTMLStyleElement | null = null

beforeAll(() => {
  shimStyle = document.createElement("style")
  shimStyle.textContent = "[popover][data-open] { display: block !important; }"
  document.head.appendChild(shimStyle)
  Element.prototype.getAnimations = () => []
  Element.prototype.scrollTo = () => {}
})

afterAll(() => {
  shimStyle?.remove()
})

afterEach(() => {
  cleanup()
})

describe("UiSdkTable + @ui-sdk/core/agent (WebMCP)", () => {
  it("exposes schema, rows, and table controls to createAgent without DOM selectors", async () => {
    const navigate = vi.fn()
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    })
    const onAgentAction = vi.fn()
    const agent = createAgent()

    render(
      <UiSdkTable
        label="Users Directory"
        resource={FIXTURE}
        navigate={navigate}
        fetcher={fetcher as unknown as typeof fetch}
        onAgentAction={onAgentAction}
        expandedRow={({ item }) => <div>Expanded: {item.email}</div>}
      />,
    )

    const snapshot = agent.snapshot()
    const tableEntry = snapshot.find(
      (c) => c.component === "inertia-table" && c.label === "Users Directory",
    )
    expect(tableEntry).toBeDefined()
    expect(tableEntry?.actions).toEqual(
      expect.arrayContaining([
        "describe",
        "readRows",
        "search",
        "setFilter",
        "sort",
        "selectRow",
        "toggleExpand",
        "runAction",
        "goToPage",
      ]),
    )

    // 1. Agent inspects schema & reads rows.
    const inspectResult = await act(() =>
      agent.act({
        steps: [
          { ref: tableEntry!.ref, action: "describe" },
          { ref: tableEntry!.ref, action: "readRows" },
        ],
      }),
    )
    expect(inspectResult.ok).toBe(true)
    const desc = inspectResult.steps[0].result as TableDescription
    expect(desc.label).toBe("Users Directory")
    expect(desc.pagination.total).toBe(42)
    expect(desc.filters[0]?.attribute).toBe("status")

    const rows = inspectResult.steps[1].result as Array<Record<string, unknown>>
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ __key: "1", name: "Ada Lovelace" })

    // 2. Agent drives sort, filter, expand, selection, and bulk action.
    const driveResult = await act(() =>
      agent.act({
        steps: [
          { ref: tableEntry!.ref, action: "setFilter", args: ["status", "in", ["blocked"]] },
          { ref: tableEntry!.ref, action: "toggleExpand", args: ["1"] },
          { ref: tableEntry!.ref, action: "selectRow", args: ["1"] },
          { ref: tableEntry!.ref, action: "goToPage", args: [2] },
        ],
      }),
    )
    expect(driveResult.ok).toBe(true)
    expect(screen.getByText("Expanded: ada@example.com")).toBeTruthy()
    expect(navigate).toHaveBeenCalledWith(
      expect.stringContaining("page=2"),
      expect.objectContaining({ only: ["users"] }),
    )
    expect(onAgentAction).toHaveBeenCalledWith({
      action: "setFilter",
      args: ["status", "in", ["blocked"]],
    })

    // 3. Agent executes a signed row action.
    const actionResult = await act(() =>
      agent.act({
        steps: [{ ref: tableEntry!.ref, action: "runAction", args: ["deactivate", "1"] }],
      }),
    )
    expect(actionResult.ok).toBe(true)
    expect(fetcher).toHaveBeenCalledWith(
      "/_table/action?token=signed",
      expect.objectContaining({ method: "POST" }),
    )
  })

  it("respects createAgent({ allow }) guardrails for destructive actions", async () => {
    const navigate = vi.fn()
    const fetcher = vi.fn()
    const blocked: string[] = []
    const agent = createAgent({
      allow: (step) => {
        if (step.action === "runAction" || step.action === "commitEdit") {
          blocked.push(step.action)
          return false
        }
        return true
      },
    })

    render(
      <UiSdkTable
        label="Protected Users"
        resource={FIXTURE}
        navigate={navigate}
        fetcher={fetcher as unknown as typeof fetch}
      />,
    )

    const tableEntry = agent
      .snapshot()
      .find((c) => c.component === "inertia-table" && c.label === "Protected Users")
    expect(tableEntry).toBeDefined()

    const sortResult = await act(() =>
      agent.act({
        steps: [{ ref: tableEntry!.ref, action: "sort", args: ["email", "desc"] }],
      }),
    )
    expect(sortResult.ok).toBe(true)
    expect(navigate).toHaveBeenCalledWith(
      expect.stringContaining("sort=-email"),
      expect.anything(),
    )

    const blockedResult = await act(() =>
      agent.act({
        steps: [{ ref: tableEntry!.ref, action: "runAction", args: ["deactivate", "1"] }],
      }),
    )
    expect(blockedResult.ok).toBe(false)
    expect(blocked).toEqual(["runAction"])
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("mounts @ui-sdk/react popover, select, and filter-chip-bar controls", async () => {
    const navigate = vi.fn()
    const agent = createAgent()

    render(
      <UiSdkTable
        label="Interactive Table"
        resource={FIXTURE}
        navigate={navigate}
      />,
    )

    const snap = agent.snapshot()
    const chipBar = snap.find((c) => c.component === "filter-chip-bar")
    const perPageSelect = snap.find(
      (c) => c.component === "select" && c.label === "Rows per page",
    )
    expect(chipBar).toBeDefined()
    expect(perPageSelect).toBeDefined()
    expect(perPageSelect?.value).toBe("15")

    // Agent removes the active status filter via FilterChipBar primitive.
    const removeChipResult = await act(() =>
      agent.act({
        steps: [{ ref: chipBar!.ref, action: "remove", args: ["status"] }],
      }),
    )
    expect(removeChipResult.ok).toBe(true)
    expect(navigate).toHaveBeenCalled()

    // Agent changes Rows per page via @ui-sdk/react/select (not wrapped in act()).
    const perPageResult = await agent.act({
      steps: [{ ref: perPageSelect!.ref, action: "setValue", args: ["30"] }],
    })
    expect(perPageResult.ok).toBe(true)
    expect(navigate).toHaveBeenCalledWith(
      expect.stringContaining("perPage=30"),
      expect.anything(),
    )
  })
})
