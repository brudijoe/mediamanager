import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { PropsWithChildren } from "react"
import { describe, expect, vi } from "vitest"
import { degraded, healthHandler, operational } from "@/testing/msw/health"
import { test } from "@/testing/msw/test"
import { useReloadWhenBackOnline } from "./useReloadWhenBackOnline"

async function renderWithHealthLoaded() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    // Stands for any page data; counting its calls shows whether it was reloaded.
    const loadVideos = vi.fn().mockResolvedValue([])

    const { result } = renderHook(() => {
        useReloadWhenBackOnline()
        return useQuery({ queryKey: ["videos"], queryFn: loadVideos })
    }, {
        wrapper: ({ children }: PropsWithChildren) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    await waitFor(() => expect(queryClient.getQueryState(queryKeys.health)?.status).toBe("success"))

    return { queryClient, loadVideos }
}

async function checkHealthAgain(queryClient: QueryClient) {
    await act(async () => {
        await queryClient.refetchQueries({ queryKey: queryKeys.health })
    })
}

describe("useReloadWhenBackOnline", () => {
    test("reloads the data once the database is back online", async ({ worker }) => {
        worker.use(healthHandler(degraded))
        const { queryClient, loadVideos } = await renderWithHealthLoaded()
        expect(loadVideos).toHaveBeenCalledOnce()

        worker.use(healthHandler(operational))
        await checkHealthAgain(queryClient)

        await waitFor(() => expect(loadVideos).toHaveBeenCalledTimes(2))
    })

    test("does not reload when the system was online the whole time", async ({ worker }) => {
        worker.use(healthHandler(operational))
        const { queryClient, loadVideos } = await renderWithHealthLoaded()

        await checkHealthAgain(queryClient)

        expect(loadVideos).toHaveBeenCalledOnce()
    })
})
