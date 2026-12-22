import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { PropsWithChildren } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { queryKeys } from "@/hooks/query-keys"
import { useLiveUpdates } from "./useLiveUpdates"

/** Stands in for the browser's WebSocket; the test plays the server. */
class FakeWebSocket {
    static all: FakeWebSocket[] = []
    readonly url: string
    onopen: (() => void) | null = null
    onmessage: (() => void) | null = null
    onclose: (() => void) | null = null
    closed = false

    constructor(url: string) {
        this.url = url
        FakeWebSocket.all.push(this)
    }

    close() {
        this.closed = true
    }

    static latest(): FakeWebSocket {
        return FakeWebSocket.all[FakeWebSocket.all.length - 1]
    }
}

beforeEach(() => {
    FakeWebSocket.all = []
    vi.stubGlobal("WebSocket", FakeWebSocket)
})

afterEach(() => {
    vi.unstubAllGlobals()
})

async function renderWithDataLoaded() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    // Stand for any page data and for the health check; counting their calls shows what reloaded.
    const loadVideos = vi.fn().mockResolvedValue([])
    const loadHealth = vi.fn().mockResolvedValue({ status: "ok" })

    const { result, unmount } = renderHook(() => {
        useLiveUpdates({ reconnectDelayMs: 10 })
        const videos = useQuery({ queryKey: queryKeys.videos, queryFn: loadVideos })
        const health = useQuery({ queryKey: queryKeys.health, queryFn: loadHealth })
        return videos.isSuccess && health.isSuccess
    }, {
        wrapper: ({ children }: PropsWithChildren) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
    })
    await waitFor(() => expect(result.current).toBe(true))
    act(() => FakeWebSocket.latest().onopen?.())
    return { loadVideos, loadHealth, unmount }
}

describe("useLiveUpdates", () => {
    it("connects to the server's live updates", async () => {
        await renderWithDataLoaded()

        expect(FakeWebSocket.latest().url).toBe(`ws://${location.host}/api/events`)
    })

    it("reloads the data and the health check when the server reports a change", async () => {
        const { loadVideos, loadHealth } = await renderWithDataLoaded()

        act(() => FakeWebSocket.latest().onmessage?.())

        await waitFor(() => expect(loadVideos).toHaveBeenCalledTimes(2))
        // The health check carries the last backup, so the header's dot turns green after a new one.
        await waitFor(() => expect(loadHealth).toHaveBeenCalledTimes(2))
    })

    it("reconnects after the connection dropped and reloads what it missed", async () => {
        const { loadVideos } = await renderWithDataLoaded()
        const first = FakeWebSocket.latest()

        act(() => first.onclose?.())
        await waitFor(() => expect(FakeWebSocket.all).toHaveLength(2))
        act(() => FakeWebSocket.latest().onopen?.())

        await waitFor(() => expect(loadVideos).toHaveBeenCalledTimes(2))
    })

    it("closes the connection and stays closed once the app is gone", async () => {
        const { unmount } = await renderWithDataLoaded()
        const socket = FakeWebSocket.latest()

        unmount()
        socket.onclose?.()
        await new Promise((resolve) => setTimeout(resolve, 50))

        expect(socket.closed).toBe(true)
        expect(FakeWebSocket.all).toHaveLength(1)
    })
})
