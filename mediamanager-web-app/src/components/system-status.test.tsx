import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SystemStatus } from "./system-status"

const mocks = vi.hoisted(() => ({
    useHealth: vi.fn(),
    refetch: vi.fn(),
}))

vi.mock("@/hooks/useHealth", () => ({
    useHealth: mocks.useHealth,
}))

function configureHealth(state = {}) {
    mocks.useHealth.mockReturnValue({
        isPending: false,
        isFetching: false,
        isOperational: true,
        isError: false,
        checks: { api: "ok", database: "ok" },
        refetch: mocks.refetch,
        ...state,
    })
}

beforeEach(() => {
    configureHealth()
})

describe("SystemStatus", () => {
    it("shows healthy API and database status", async () => {
        const user = userEvent.setup()
        render(<SystemStatus />)

        await user.click(screen.getByRole("button", { name: "System status" }))

        expect(screen.getByText("All systems operational")).toBeInTheDocument()
        const dialog = screen.getByRole("dialog")
        expect(within(dialog).getAllByText("Online")).toHaveLength(2)
    })

    it("shows a degraded database status", async () => {
        configureHealth({
            isOperational: false,
            checks: { api: "ok", database: "error" },
        })
        const user = userEvent.setup()
        render(<SystemStatus />)

        await user.click(screen.getByRole("button", { name: "System status" }))

        const dialog = screen.getByRole("dialog")
        expect(within(dialog).getByText("System partially unavailable")).toBeInTheDocument()
        expect(within(dialog).getByText("Offline")).toBeInTheDocument()
    })

    it("shows green when all systems are operational", () => {
        render(<SystemStatus />)

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success")
    })

    it("shows amber when the system is only partially unavailable", () => {
        configureHealth({
            isOperational: false,
            checks: { api: "ok", database: "error" },
        })
        render(<SystemStatus />)

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-warning")
    })

    it("shows red when the backend cannot be reached", async () => {
        configureHealth({ isOperational: false, isError: true, checks: undefined })
        const user = userEvent.setup()
        render(<SystemStatus />)

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-destructive")
        await user.click(screen.getByRole("button", { name: "System status" }))
        const dialog = screen.getByRole("dialog")
        expect(within(dialog).getByText("Connection unavailable")).toBeInTheDocument()
        expect(within(dialog).getByText("Offline")).toBeInTheDocument()
        // The database cannot be checked without the backend.
        expect(within(dialog).getByText("Unknown")).toBeInTheDocument()
    })

    it("shows a spinner and disables refresh while checking again", async () => {
        configureHealth({ isFetching: true, data: { status: "operational" } })
        const user = userEvent.setup()
        render(<SystemStatus />)

        await user.click(screen.getByRole("button", { name: "System status" }))

        const refreshButton = screen.getByRole("button", { name: "Refresh system status" })
        expect(refreshButton).toBeDisabled()
        expect(refreshButton.querySelector(".animate-spin")).not.toBeNull()
    })

    it("requests a refresh when the refresh control is activated", async () => {
        const user = userEvent.setup()
        render(<SystemStatus />)

        await user.click(screen.getByRole("button", { name: "System status" }))
        await user.click(screen.getByRole("button", { name: "Refresh system status" }))

        expect(mocks.refetch).toHaveBeenCalledOnce()
    })
})