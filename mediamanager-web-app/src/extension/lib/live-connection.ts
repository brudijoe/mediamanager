// Live updates (ADR 0016): the background keeps one WebSocket to the server,
// which reports every change, no matter if the app or the extension made it.

/** What the connection does when the socket opens, gets a message or closes. */
export type LiveSocketHandlers = {
    onOpen: () => void;
    onMessage: () => void;
    onClose: () => void;
};

/** The part of a WebSocket the connection uses, so tests can play the server. */
type LiveSocket = {
    send: (data: string) => void;
    close: () => void;
};

type LiveConnectionDependencies = {
    /** Mediamanager's address from the options page, e.g. http://localhost:5173. */
    baseUrl: () => Promise<string>;
    open: (url: string, handlers: LiveSocketHandlers) => LiveSocket;
    /** Something changed: the overlay on YouTube reloads. */
    onChange: () => void;
    pingIntervalMs?: number;
    reconnectDelayMs?: number;
};

/** "http://pi.local:8080" → "ws://pi.local:8080/api/events" (https → wss). */
export function liveUpdatesUrl(baseUrl: string): string {
    return `${baseUrl.replace(/^http/, "ws")}/api/events`;
}

export function createLiveConnection({
    baseUrl,
    open,
    onChange,
    // Chrome ends an idle service worker after 30 s. Since Chrome 116 a message
    // on an open WebSocket counts as activity, so a ping every 20 s keeps the
    // worker and the connection alive.
    pingIntervalMs = 20_000,
    reconnectDelayMs = 5_000,
}: LiveConnectionDependencies) {
    let socket: LiveSocket | null = null;
    let connecting = false;
    let wasConnected = false;

    async function connect() {
        if (socket || connecting) {
            return;
        }
        // Two starts at once (e.g. right after an address change) must not open two connections.
        connecting = true;
        let ping: ReturnType<typeof setInterval> | undefined;
        try {
            const current: LiveSocket = open(liveUpdatesUrl(await baseUrl()), {
                onOpen() {
                    ping = setInterval(() => current.send("ping"), pingIntervalMs);
                    // Changes made while the connection was down were not reported.
                    if (wasConnected) {
                        onChange();
                    }
                    wasConnected = true;
                },
                onMessage: onChange,
                // The server restarted or is offline, or the address changed: try again.
                onClose() {
                    clearInterval(ping);
                    socket = null;
                    setTimeout(() => void connect(), reconnectDelayMs);
                },
            });
            socket = current;
        } finally {
            connecting = false;
        }
    }

    return {
        connect,
        /** After a new address on the options page; onclose connects to it. */
        reconnect() {
            socket?.close();
        },
    };
}
