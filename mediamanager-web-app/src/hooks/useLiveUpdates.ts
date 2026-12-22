import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"

function liveUpdatesUrl(): string {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:"
    return `${protocol}//${location.host}/api/events`
}

/**
 * Reloads the data whenever the server reports a change (ADR 0016), e.g.
 * highlights or members saved by the Chrome extension on YouTube. The app
 * never reloads on its own (staleTime: Infinity), so without this an open
 * page would show the old state until the user reloads it.
 */
export function useLiveUpdates({ reconnectDelayMs = 2000 } = {}) {
    const queryClient = useQueryClient()

    useEffect(() => {
        let socket: WebSocket | null = null
        let retry: ReturnType<typeof setTimeout> | undefined
        let stopped = false
        let wasConnected = false

        function reload() {
            // Health too: it carries the last backup (ADR 0030), so the header's dot turns green
            // as soon as the PC reports a new one.
            void queryClient.invalidateQueries()
        }

        function connect() {
            socket = new WebSocket(liveUpdatesUrl())
            socket.onopen = () => {
                // Changes made while the connection was down were not reported.
                if (wasConnected) {
                    reload()
                }
                wasConnected = true
            }
            socket.onmessage = reload
            // The backend restarted or is offline: try again shortly.
            socket.onclose = () => {
                if (!stopped) {
                    retry = setTimeout(connect, reconnectDelayMs)
                }
            }
        }

        connect()
        return () => {
            stopped = true
            clearTimeout(retry)
            socket?.close()
        }
    }, [queryClient, reconnectDelayMs])
}
