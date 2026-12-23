import { screen, waitFor } from "@testing-library/react"
import type { SetupWorker } from "msw/browser"
import { describe, expect } from "vitest"
import { queryKeys } from "@/hooks/query-keys"
import { degraded, healthFailureHandler, healthHandler, healthPendingHandler, operational, operationalWithBackupDaysAgo } from "@/testing/msw/health"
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
        // Neither the database, the last backup nor the version can be asked without the backend.
        expect(screen.getAllByText("Unknown")).toHaveLength(3)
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

    test("warns about no backup in development, where a copied database carries an old report", async ({ worker }) => {
        await renderStatus(worker, { ...operationalWithBackupDaysAgo(8), commit: null })

        expect(screen.getByText("Only in production")).toBeInTheDocument()
        expect(screen.queryByText("8 days ago")).not.toBeInTheDocument()
        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success")
    })

    test("shows the last backup next to the systems", async ({ worker }) => {
        await renderStatus(worker, operational)

        expect(screen.getByText("3 hours ago")).toHaveClass("text-success")
        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success")
    })

    test("turns the dot amber when the last backup is more than 2 days old", async ({ worker }) => {
        await renderStatus(worker, operationalWithBackupDaysAgo(3))

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-warning")
        expect(screen.getByText("Backup overdue")).toBeInTheDocument()
        expect(screen.getByText("3 days ago")).toHaveClass("text-warning")
    })

    test("turns the dot red when there was no backup for a week", async ({ worker }) => {
        await renderStatus(worker, operationalWithBackupDaysAgo(8))

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-destructive")
        expect(screen.getByText(/no backup for more than a week/)).toBeInTheDocument()
    })

    test("keeps the dot green before the first backup report", async ({ worker }) => {
        await renderStatus(worker, { ...operational, lastBackupAt: null })

        expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success")
        expect(screen.getByText("None yet")).toHaveClass("text-destructive")
    })
})
