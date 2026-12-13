import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, vi, type Mock } from "vitest"
import { ApiError } from "@/api/api-error"
import { shouldThrowQueryError } from "@/lib/query-client"
import { degraded, healthHandler, operational } from "@/testing/msw/health"
import { test } from "@/testing/msw/test"
import { PageErrorBoundary } from "./page-error-boundary"

const databaseOffline = new ApiError("The database is unavailable.", 503)

let loadPage: Mock<() => Promise<string>>

// Any page: it only loads data and has no error handling of its own.
function TestPage() {
    const { data } = useQuery({ queryKey: ["page"], queryFn: loadPage })
    return <p>{data ?? "Loading"}</p>
}

function renderPage() {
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
    vi.restoreAllMocks()
})

describe("PageErrorBoundary", () => {
    test("shows the error for any page that fails and loads it again on retry", async ({ worker }) => {
        loadPage.mockRejectedValueOnce(databaseOffline).mockResolvedValue("Page content")
        worker.use(healthHandler(degraded))
        renderPage()

        const alert = await screen.findByRole("alert")
        expect(alert).toHaveTextContent("This page could not be loaded.")
        expect(alert).toHaveTextContent("The database is offline.")

        await userEvent.click(screen.getByRole("button", { name: "Try again" }))

        expect(await screen.findByText("Page content")).toBeInTheDocument()
    })

    test("loads the page on its own once the database is back online", async ({ worker }) => {
        loadPage.mockRejectedValueOnce(databaseOffline).mockResolvedValue("Page content")
        worker.use(healthHandler(degraded))
        const queryClient = renderPage()
        await screen.findByRole("alert")
        // The page error shows before the first health answer arrives. Switch
        // to "online" only after "offline" arrived; otherwise the test races
        // that first request and fails when the machine is busy.
        await waitFor(() => expect(queryClient.getQueryData(queryKeys.health)).toEqual(degraded))

        worker.use(healthHandler(operational))
        await act(async () => {
            await queryClient.refetchQueries({ queryKey: queryKeys.health })
        })

        expect(await screen.findByText("Page content")).toBeInTheDocument()
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })

    test("keeps showing loaded data when a later reload fails", async ({ worker }) => {
        loadPage.mockResolvedValueOnce("Page content").mockRejectedValue(databaseOffline)
        worker.use(healthHandler(operational))
        const queryClient = renderPage()
        await screen.findByText("Page content")

        await act(async () => {
            await queryClient.refetchQueries({ queryKey: ["page"] })
        })

        expect(screen.getByText("Page content")).toBeInTheDocument()
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })
})
