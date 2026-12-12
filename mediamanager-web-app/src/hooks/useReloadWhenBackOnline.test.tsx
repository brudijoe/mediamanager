import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { PropsWithChildren } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useReloadWhenBackOnline } from "./useReloadWhenBackOnline"

afterEach(() => {
    vi.unstubAllGlobals()
})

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

function setup(firstHealth: object) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    const fetchMock = vi.fn().mockResolvedValue(Response.json(firstHealth))
    vi.stubGlobal("fetch", fetchMock)
    const loadLinks = vi.fn().mockResolvedValue([])

    const { result } = renderHook(() => {
        useReloadWhenBackOnline()
        return useQuery({ queryKey: ["links"], queryFn: loadLinks })
    }, {
        wrapper: ({ children }: PropsWithChildren) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
    })

    return { queryClient, fetchMock, loadLinks, result }
}

describe("useReloadWhenBackOnline", () => {
    it("reloads the data once the database is back online", async () => {
        const { queryClient, fetchMock, loadLinks, result } = setup(degraded)
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
        expect(loadLinks).toHaveBeenCalledOnce()

        fetchMock.mockResolvedValue(Response.json(operational))
        await act(async () => {
            await queryClient.refetchQueries({ queryKey: queryKeys.health })
        })

        await waitFor(() => expect(loadLinks).toHaveBeenCalledTimes(2))
    })

    it("does not reload when the system was online the whole time", async () => {
        const { queryClient, fetchMock, loadLinks, result } = setup(operational)
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

        await act(async () => {
            await queryClient.refetchQueries({ queryKey: queryKeys.health })
        })

        expect(loadLinks).toHaveBeenCalledOnce()
    })
})
