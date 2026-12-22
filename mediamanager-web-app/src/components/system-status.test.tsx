import { screen, waitFor } from "@testing-library/react"
import type { SetupWorker } from "msw/browser"
import { describe, expect } from "vitest"
import { queryKeys } from "@/hooks/query-keys"
import { degraded, healthFailureHandler, healthHandler, healthPendingHandler, operational } from "@/testing/msw/health"
import { test } from "@/testing/msw/test"
import { renderWithQueryClient } from "@/testing/render-with-query-client"
import { SystemStatusCard, SystemStatusDot } from "./system-status"

/** Renders the status and waits until the first health check has answered. */
async function renderStatus(worker: SetupWorker, health: Parameters<typeof healthHandler>[0] | "failure") {
    if (health === "failure") {
        worker.use(healthFailureHandler())
    } else {
        worker.use(healthHandler(health))
    }
    const result = renderWithQueryClient(
        <>
            <SystemStatusDot />
            <SystemStatusCard />
        </>,
    )
    await waitFor(() => expect(result.queryClient.isFetching()).toBe(0))
    return result
}

describe("SystemStatusCard", () => {
    test("shows healthy API and database status", async ({ worker }) => {
        await renderStatus(worker, operational)

        expect(screen.getByText("All systems operational")).toBeInTheDocument()
        expect(screen.getAllByText("Online")).toHaveLength(2)
    })

    test("shows a degraded database status", async ({ worker }) => {
        await renderStatus(worker, degraded)

        expect(screen.getByText("System partially unavailable")).toBeInTheDocument()
        expect(screen.getByText("Offline")).toBeInTheDocument()
    })

    test("shows green when all systems are operational", async ({ worker }) => {
        await renderStatus(worker, operational)

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success")
    })

    test("shows amber when the system is only partially unavailable", async ({ worker }) => {
        await renderStatus(worker, degraded)

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-warning")
    })

    test("shows red when the backend cannot be reached", async ({ worker }) => {
        await renderStatus(worker, "failure")

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-destructive")
        expect(screen.getByText("Connection unavailable")).toBeInTheDocument()
        expect(screen.getByText("Offline")).toBeInTheDocument()
        // Neither the database nor the version can be asked without the backend.
        expect(screen.getAllByText("Unknown")).toHaveLength(2)
    })

    test("shows a spinner and disables refresh while checking again", async ({ worker }) => {
        const { queryClient } = await renderStatus(worker, degraded)

        // The next check, e.g. from polling while the database is offline, never answers.
        worker.use(healthPendingHandler())
        void queryClient.refetchQueries({ queryKey: queryKeys.health })

        const refreshButton = screen.getByRole("button", { name: "Refresh system status" })
        await waitFor(() => expect(refreshButton).toBeDisabled())
        expect(refreshButton.querySelector(".animate-spin")).not.toBeNull()
    })

    test("checks again when the refresh control is activated", async ({ worker }) => {
        const { user } = await renderStatus(worker, degraded)
        expect(screen.getByText("System partially unavailable")).toBeInTheDocument()

        // The database is back online.
        worker.use(healthHandler(operational))
        await user.click(screen.getByRole("button", { name: "Refresh system status" }))

        expect(await screen.findByText("All systems operational")).toBeInTheDocument()
    })

    test("keeps the spinner for about a second, even when the check answers at once", async ({ worker }) => {
        const { user, queryClient } = await renderStatus(worker, operational)

        const refreshButton = screen.getByRole("button", { name: "Refresh system status" })
        await user.click(refreshButton)

        // The check has already answered, but the button still shows the spinner.
        await waitFor(() => expect(queryClient.isFetching()).toBe(0))
        expect(refreshButton).toBeDisabled()
        expect(refreshButton.querySelector(".animate-spin")).not.toBeNull()

        await waitFor(() => expect(refreshButton).toBeEnabled(), { timeout: 2000 })
    })

    test("links the commit the backend runs to GitHub", async ({ worker }) => {
        await renderStatus(worker, operational)

        const commit = screen.getByRole("link", { name: "928437d" })
        expect(commit).toHaveAttribute("href", `https://github.com/brudijoe/mediamanager/commit/${operational.commit}`)
    })

    test("names a backend without a commit as development", async ({ worker }) => {
        await renderStatus(worker, { ...operational, commit: null })

        expect(screen.getByText("Development")).toBeInTheDocument()
    })
})
