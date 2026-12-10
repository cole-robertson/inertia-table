import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  clearRenderers,
  registerColumnRenderer,
  Table,
  type TableResource,
} from "../src/index"

interface DemoUser {
  id: number
  name: string
  status: string
}

const FIXTURE: TableResource<DemoUser> = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../../protocol/fixtures/full-table.json"),
    "utf8",
  ),
)

afterEach(() => {
  cleanup()
  clearRenderers()
})

describe("<Table />", () => {
  it("renders columns, rows, badges, and footer aggregates", () => {
    render(<Table resource={FIXTURE} navigate={vi.fn()} />)

    expect(screen.getByText("Full Name")).toBeTruthy()
    expect(screen.getByText("Ada Lovelace")).toBeTruthy()
    expect(screen.getByText("Grace Hopper")).toBeTruthy()
    expect(screen.getByText("Active")).toBeTruthy()
    expect(screen.getByText("Inactive")).toBeTruthy()
    // Footer aggregate count
    const tfoot = document.querySelector("tfoot")
    expect(tfoot?.textContent).toContain("2")
  })

  it("navigates with updated sort URL on column click and multi-sort with Shift", () => {
    const navigate = vi.fn()
    render(<Table resource={FIXTURE} baseUrl="/users" navigate={navigate} />)

    fireEvent.click(screen.getByRole("button", { name: "Full Name" }))
    expect(navigate).toHaveBeenCalledWith(
      "/users?sort=-name",
      expect.objectContaining({ only: ["users"] }),
    )

    fireEvent.click(screen.getByRole("button", { name: "Status" }), {
      shiftKey: true,
    })
    expect(navigate).toHaveBeenLastCalledWith(
      "/users?sort=name%2Cstatus",
      expect.anything(),
    )
  })

  it("opens confirmation modal with Action Forms and submits to signed endpoint", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    })
    const navigate = vi.fn()

    render(
      <Table
        resource={FIXTURE}
        baseUrl="/users"
        navigate={navigate}
        fetcher={fetcher as unknown as typeof fetch}
      />,
    )

    const deactivateButtons = screen.getAllByRole("button", {
      name: "Deactivate",
    })
    fireEvent.click(deactivateButtons[0]!)

    expect(screen.getByRole("dialog")).toBeTruthy()
    const reasonInput = screen.getByLabelText("Reason")
    fireEvent.change(reasonInput, { target: { value: "Left company" } })

    const modalButtons = screen.getAllByRole("button", { name: "Deactivate" })
    fireEvent.click(modalButtons[modalButtons.length - 1]!)

    await waitFor(() => {
      expect(fetcher).toHaveBeenCalledWith(
        "/_inertia_table/action?token=signed",
        expect.objectContaining({ method: "POST" }),
      )
    })

    const body = JSON.parse(fetcher.mock.calls[0]![1].body)
    expect(body.action).toBe("deactivate")
    expect(body.selection).toEqual({ all: false, keys: ["1"], excluded: [] })
    expect(body.data).toEqual({ reason: "Left company" })
  })

  it("supports inline cell editing and PATCHes signed edit endpoint", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    })
    const navigate = vi.fn()

    render(
      <Table
        resource={FIXTURE}
        baseUrl="/users"
        navigate={navigate}
        fetcher={fetcher as unknown as typeof fetch}
      />,
    )

    const editBtns = screen.getAllByRole("button", { name: "Edit Full Name" })
    fireEvent.click(editBtns[0]!)

    const input = screen.getByDisplayValue("Ada Lovelace")
    fireEvent.change(input, { target: { value: "Augusta Ada" } })
    fireEvent.keyDown(input, { key: "Enter" })

    await waitFor(() => {
      expect(fetcher).toHaveBeenCalledWith(
        "/_inertia_table/edit?token=signed",
        expect.objectContaining({ method: "PATCH" }),
      )
    })

    const body = JSON.parse(fetcher.mock.calls[0]![1].body)
    expect(body).toEqual({
      key: "1",
      attribute: "name",
      value: "Augusta Ada",
    })
  })

  it("lazy-loads expandable row details via signed endpoint", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { bio: "First programmer" } }),
    })

    render(
      <Table
        resource={FIXTURE}
        navigate={vi.fn()}
        fetcher={fetcher as unknown as typeof fetch}
        expandedRow={({ data, loading }) =>
          loading ? (
            <span>Loading...</span>
          ) : (
            <span>Bio: {(data as { bio?: string } | null)?.bio}</span>
          )
        }
      />,
    )

    const expandBtn = screen.getByRole("button", { name: "Expand row" })
    fireEvent.click(expandBtn)

    await waitFor(() => {
      expect(screen.getByText("Bio: First programmer")).toBeTruthy()
    })
  })

  it("supports reusable column renderers and local cell slot overrides", () => {
    registerColumnRenderer("badge", ({ value }) => (
      <span data-testid="custom-badge">REGISTERED:{String(value)}</span>
    ))

    render(
      <Table
        resource={FIXTURE}
        navigate={vi.fn()}
        cell={{
          name: ({ item }) => <strong>CUSTOM:{item.name}</strong>,
        }}
      />,
    )

    expect(screen.getByText("CUSTOM:Ada Lovelace")).toBeTruthy()
    expect(screen.getAllByTestId("custom-badge")[0]?.textContent).toBe(
      "REGISTERED:active",
    )
  })

  it("portals topbar dropdowns to document.body and closes on Escape", () => {
    const { container } = render(
      <Table resource={FIXTURE} navigate={vi.fn()} />,
    )

    const columnsBtn = screen.getByRole("button", { name: /Columns/i })
    fireEvent.click(columnsBtn)

    const popover = document.body.querySelector(".it-popover-fixed")
    expect(popover).toBeTruthy()
    expect(container.contains(popover)).toBe(false)
    expect(screen.getByText("Show all")).toBeTruthy()

    fireEvent.keyDown(document, { key: "Escape" })
    expect(document.body.querySelector(".it-popover-fixed")).toBeNull()
  })
})
