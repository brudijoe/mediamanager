import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"
import { ApiError } from "@/api/api-error"
import { shouldThrowQueryError } from "@/lib/query-client"
import { PageErrorBoundary } from "./page-error-boundary"

const degraded = {
    status: "degraded",
    checks: { api: "ok", database: "error" },
    timestamp: "2026-10-31T12:00:00.000Z",
}

const operational = {
    status: "operational",
    checks: { api: "ok", database: "ok" },
    timestamp: "2026-10-31T12:00:10.000Z",
}

const databaseOffline = new ApiError("The database is unavailable.", 503)

let loadPage: Mock<() => Promise<string>>

// Any page: it only loads data and has no error handling of its own.
function TestPage() {
    const { data } = useQuery({ queryKey: ["page"], queryFn: loadPage })
    return <p>{data ?? "Loading"}</p>
}

function renderPage(health: object) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(health)))
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, throwOnError: shouldThrowQueryError } },
    })
    render(
        <MemoryRouter>
            <QueryClientProvider client={queryClient}>
                <PageErrorBoundary>
                    <TestPage />
                </PageErrorBoundary>
            </QueryClientProvider>
        </MemoryRouter>,
    )
    return queryClient
}

beforeEach(() => {
    loadPage = vi.fn<() => Promise<string>>()
    // React logs every caught render error; that is expected here.
    vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe("PageErrorBoundary", () => {
    it("shows the error for any page that fails and loads it again on retry", async () => {
        loadPage.mockRejectedValueOnce(databaseOffline).mockResolvedValue("Page content")
        renderPage(degraded)

        const alert = await screen.findByRole("alert")
        expect(alert).toHaveTextContent("This page could not be loaded.")
        expect(alert).toHaveTextContent("The database is offline.")

        await userEvent.click(screen.getByRole("button", { name: "Try again" }))

        expect(await screen.findByText("Page content")).toBeInTheDocument()
    })

    it("loads the page on its own once the database is back online", async () => {
        loadPage.mockRejectedValueOnce(databaseOffline).mockResolvedValue("Page content")
        const queryClient = renderPage(degraded)
        await screen.findByRole("alert")

        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(operational)))
        await act(async () => {
            await queryClient.refetchQueries({ queryKey: queryKeys.health })
        })

        expect(await screen.findByText("Page content")).toBeInTheDocument()
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })

    it("keeps showing loaded data when a later reload fails", async () => {
        loadPage.mockResolvedValueOnce("Page content").mockRejectedValue(databaseOffline)
        const queryClient = renderPage(operational)
        await screen.findByText("Page content")

        await act(async () => {
            await queryClient.refetchQueries({ queryKey: ["page"] })
        })

        expect(screen.getByText("Page content")).toBeInTheDocument()
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })
})
