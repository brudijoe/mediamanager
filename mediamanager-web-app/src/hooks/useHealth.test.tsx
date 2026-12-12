import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { PropsWithChildren } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { getHealthPollInterval, HEALTH_POLL_INTERVAL_MS, useHealth, type HealthResponse } from "./useHealth"

afterEach(() => {
    vi.unstubAllGlobals()
})

function createWrapper() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })

    return function Wrapper({ children }: PropsWithChildren) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    }
}

describe("useHealth", () => {
    it("marks the service operational when API and database are healthy", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
            status: "operational",
            checks: { api: "ok", database: "ok" },
            timestamp: "2026-10-31T12:00:00.000Z",
        })))

        const { result } = renderHook(() => useHealth(), { wrapper: createWrapper() })
        await waitFor(() => expect(result.current.isOperational).toBe(true))

        expect(result.current.checks).toEqual({ api: "ok", database: "ok" })
    })

    it("treats HTTP 503 as a degraded status response", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
            status: "degraded",
            checks: { api: "ok", database: "error" },
            timestamp: "2026-10-31T12:00:00.000Z",
        }, { status: 503 })))

        const { result } = renderHook(() => useHealth(), { wrapper: createWrapper() })
        await waitFor(() => expect(result.current.data?.status).toBe("degraded"))

        expect(result.current.isError).toBe(false)
        expect(result.current.isOperational).toBe(false)
    })

    it("marks unexpected HTTP failures as errors", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })))

        const { result } = renderHook(() => useHealth(), { wrapper: createWrapper() })
        await waitFor(() => expect(result.current.isError).toBe(true))

        expect(result.current.isOperational).toBe(false)
    })

    it("refetches health when requested", async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(Response.json({
                status: "operational",
                checks: { api: "ok", database: "ok" },
                timestamp: "2026-10-31T12:00:00.000Z",
            }))
            .mockResolvedValueOnce(Response.json({
                status: "degraded",
                checks: { api: "ok", database: "error" },
                timestamp: "2026-10-31T12:05:00.000Z",
            }))
        vi.stubGlobal("fetch", fetchMock)

        const { result } = renderHook(() => useHealth(), { wrapper: createWrapper() })
        await waitFor(() => expect(result.current.data?.status).toBe("operational"))

        await act(async () => {
            await result.current.refetch()
        })

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(result.current.data?.status).toBe("degraded")
    })

    it("polls only while something is offline", async () => {
        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        })
        const fetchMock = vi.fn().mockResolvedValue(Response.json({
            status: "degraded",
            checks: { api: "ok", database: "error" },
            timestamp: "2026-10-31T12:00:00.000Z",
        }, { status: 503 }))
        vi.stubGlobal("fetch", fetchMock)

        const { result } = renderHook(() => useHealth(), {
            wrapper: ({ children }: PropsWithChildren) => (
                <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
            ),
        })
        await waitFor(() => expect(result.current.data?.status).toBe("degraded"))

        const query = queryClient.getQueryCache().find<HealthResponse>({ queryKey: queryKeys.health })!
        expect(getHealthPollInterval(query)).toBe(HEALTH_POLL_INTERVAL_MS)

        fetchMock.mockResolvedValue(Response.json({
            status: "operational",
            checks: { api: "ok", database: "ok" },
            timestamp: "2026-10-31T12:00:10.000Z",
        }))
        await act(async () => {
            await result.current.refetch()
        })

        expect(getHealthPollInterval(query)).toBe(false)
    })
})
