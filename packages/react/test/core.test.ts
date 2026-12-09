import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import {
  buildTableUrl,
  computeSelectedCount,
  INITIAL_SELECTION,
  isRowSelected,
  parseSearchSyntax,
  parseTableQuery,
  resetTranslations,
  selectAllRows,
  setTranslations,
  togglePageSelection,
  toggleRowSelection,
  toSelectionPayload,
  translate,
  type TableResource,
} from "../src/headless/index"

const FIXTURES_DIR = resolve(__dirname, "../../../protocol/fixtures")

describe("Protocol fixture conformance", () => {
  it("parses all multi-table query fixtures identically", () => {
    const fixture = JSON.parse(
      readFileSync(resolve(FIXTURES_DIR, "multi-table-query.json"), "utf8"),
    ) as {
      cases: Array<{
        name: string
        tableName: string
        query: string
        expected: ReturnType<typeof parseTableQuery>
      }>
    }

    for (const c of fixture.cases) {
      expect(parseTableQuery(c.query, c.tableName), c.name).toEqual(c.expected)
    }
  })

  it("validates full-table fixture matches TableResource contract", () => {
    const resource = JSON.parse(
      readFileSync(resolve(FIXTURES_DIR, "full-table.json"), "utf8"),
    ) as TableResource
    expect(resource.version).toBe(1)
    expect(resource.columns.length).toBe(4)
    expect(resource.results.data.length).toBe(2)
    expect(resource.aggregates.id?.formatted).toBe("2")
  })
})

describe("buildTableUrl", () => {
  const defaults = {
    sort: [{ attribute: "name", direction: "asc" as const }],
    columns: ["id", "name", "status"],
    perPage: 15,
    filters: [],
  }

  it("omits default values and preserves unrelated query params", () => {
    const url = buildTableUrl(
      "/users?tab=active&page=3&sort=-name",
      "default",
      {
        search: "",
        sort: [{ attribute: "name", direction: "asc" }],
        filters: [],
        columns: ["id", "name", "status"],
        page: 1,
        perPage: 15,
        cursor: null,
        viewId: null,
      },
      defaults,
    )
    expect(url).toBe("/users?tab=active")
  })

  it("namespaces named tables without touching sibling table params", () => {
    const url = buildTableUrl(
      "/dashboard?sort=name&daemons[page]=1",
      "daemons",
      {
        search: "worker",
        sort: [{ attribute: "uptime", direction: "desc" }],
        filters: [{ attribute: "status", clause: "in", value: ["running", "idle"] }],
        columns: ["id", "name", "status"],
        page: 2,
        perPage: 50,
        cursor: null,
        viewId: null,
      },
      defaults,
    )
    expect(url).toContain("sort=name")
    const parsed = parseTableQuery(url.split("?")[1]!, "daemons")
    expect(parsed.search).toBe("worker")
    expect(parsed.sort).toEqual([{ attribute: "uptime", direction: "desc" }])
    expect(parsed.filters).toEqual([
      { attribute: "status", clause: "in", value: ["running", "idle"] },
    ])
    expect(parsed.page).toBe(2)
    expect(parsed.perPage).toBe(50)
  })
})

describe("parseSearchSyntax", () => {
  const keys = [
    { key: "status", label: "Status", type: "set" },
    { key: "visits", label: "Visits", type: "numeric" },
    { key: "created", label: "Created", type: "date" },
  ]

  it("parses tokens, negation, comparisons, ranges, lists, quotes, and free text", () => {
    const parsed = parseSearchSyntax(
      'status:active,pending -status:deleted visits:>=100 created:2025-01-01..2025-12-31 "Ada Lovelace"',
      keys,
    )
    expect(parsed.diagnostics).toEqual([])
    expect(parsed.freeText).toBe("Ada Lovelace")
    expect(parsed.tokens).toHaveLength(4)
    expect(parsed.tokens[0]).toMatchObject({
      key: "status",
      negated: false,
      operator: "in",
      value: ["active", "pending"],
      valid: true,
    })
    expect(parsed.tokens[1]).toMatchObject({
      key: "status",
      negated: true,
      operator: "equals",
      value: "deleted",
      valid: true,
    })
    expect(parsed.tokens[2]).toMatchObject({
      key: "visits",
      operator: ">=",
      value: "100",
      valid: true,
    })
    expect(parsed.tokens[3]).toMatchObject({
      key: "created",
      operator: "between",
      value: ["2025-01-01", "2025-12-31"],
      valid: true,
    })
  })

  it("reports diagnostics for unknown keys and empty values", () => {
    const parsed = parseSearchSyntax("bogus:123 status:", keys)
    expect(parsed.diagnostics).toHaveLength(2)
    expect(parsed.tokens.every((t) => !t.valid)).toBe(true)
  })
})

describe("Selection state machine", () => {
  it("supports select all across pages with individual exclusions", () => {
    let state = selectAllRows()
    expect(isRowSelected(state, "1")).toBe(true)
    expect(computeSelectedCount(state, 100)).toBe(100)

    state = toggleRowSelection(state, "2")
    expect(isRowSelected(state, "2")).toBe(false)
    expect(computeSelectedCount(state, 100)).toBe(99)
    expect(toSelectionPayload(state)).toEqual({
      all: true,
      keys: [],
      excluded: ["2"],
    })
  })

  it("toggles page selection cleanly", () => {
    let state = togglePageSelection(INITIAL_SELECTION, ["1", "2", "3"])
    expect(state.selectedKeys).toEqual(["1", "2", "3"])
    state = togglePageSelection(state, ["1", "2", "3"])
    expect(state.selectedKeys).toEqual([])
  })
})

describe("Translations", () => {
  it("interpolates placeholders and supports functional overrides", () => {
    expect(translate("selected_rows_of_total", { count: 3, total: 50 })).toBe(
      "3 of 50 rows selected",
    )
    setTranslations({
      selected_rows: ({ count }) => `Selected ${count} items!`,
    })
    expect(translate("selected_rows", { count: 7 })).toBe("Selected 7 items!")
    resetTranslations()
  })
})
