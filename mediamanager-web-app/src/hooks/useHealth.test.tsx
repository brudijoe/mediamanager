import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { queryKeys } from "@/hooks/query-keys"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { PropsWithChildren } from "react"
import { describe, expect } from "vitest"
import { degraded, healthFailureHandler, healthHandler, operational } from "@/testing/msw/health"
import { test } from "@/testing/msw/test"
import { getHealthPollInterval, HEALTH_POLL_INTERVAL_MS, useHealth, type HealthResponse } from "./useHealth"

function renderUseHealth() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    const { result } = renderHook(() => useHealth(), {
        wrapper: ({ children }: PropsWithChildren) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
    })
    return { queryClient, result }
}

describe("useHealth", () => {
    test("marks the service operational when API and database are healthy", async ({ worker }) => {
        worker.use(healthHandler(operational))

        const { result } = renderUseHealth()
        await waitFor(() => expect(result.current.isOperational).toBe(true))

        expect(result.current.checks).toEqual({ api: "ok", database: "ok" })
    })

    test("treats HTTP 503 as a degraded status response", async ({ worker }) => {
        worker.use(healthHandler(degraded))

        const { result } = renderUseHealth()
        await waitFor(() => expect(result.current.data?.status).toBe("degraded"))

        expect(result.current.isError).toBe(false)
        expect(result.current.isOperational).toBe(false)
    })

    test("marks unexpected HTTP failures as errors", async ({ worker }) => {
        worker.use(healthFailureHandler())

        const { result } = renderUseHealth()
        await waitFor(() => expect(result.current.isError).toBe(true))

        expect(result.current.isOperational).toBe(false)
    })

    test("refetches health when requested", async ({ worker }) => {
        worker.use(healthHandler(operational))
        const { result } = renderUseHealth()
        await waitFor(() => expect(result.current.data?.status).toBe("operational"))

        // Added handlers come first, so the next check answers "degraded".
        worker.use(healthHandler(degraded))
        await act(async () => {
            await result.current.refetch()
        })

        expect(result.current.data?.status).toBe("degraded")
    })

    test("polls only while something is offline", async ({ worker }) => {
        worker.use(healthHandler(degraded))
        const { queryClient, result } = renderUseHealth()
        await waitFor(() => expect(result.current.data?.status).toBe("degraded"))

        const query = queryClient.getQueryCache().find<HealthResponse>({ queryKey: queryKeys.health })!
        expect(getHealthPollInterval(query)).toBe(HEALTH_POLL_INTERVAL_MS)

        worker.use(healthHandler(operational))
        await act(async () => {
            await result.current.refetch()
        })

        expect(getHealthPollInterval(query)).toBe(false)
    })
})
