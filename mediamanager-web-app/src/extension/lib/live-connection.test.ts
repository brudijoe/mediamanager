import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveConnection, liveUpdatesUrl, type LiveSocketHandlers } from "./live-connection";

/** Plays the server: the test opens, sends and closes by hand. */
class FakeSocket {
    sent: string[] = [];
    closed = false;
    readonly url: string;
    private readonly handlers: LiveSocketHandlers;

    constructor(url: string, handlers: LiveSocketHandlers) {
        this.url = url;
        this.handlers = handlers;
    }

    onopen() {
        this.handlers.onOpen();
    }

    onmessage() {
        this.handlers.onMessage();
    }

    onclose() {
        this.handlers.onClose();
    }

    send(data: string) {
        this.sent.push(data);
    }

    close() {
        this.closed = true;
        this.onclose();
    }
}

function setup(baseUrl = "http://localhost:5173") {
    const sockets: FakeSocket[] = [];
    const onChange = vi.fn();
    let address = baseUrl;
    const connection = createLiveConnection({
        baseUrl: async () => address,
        open: (url, handlers) => {
            const socket = new FakeSocket(url, handlers);
            sockets.push(socket);
            return socket;
        },
        onChange,
        pingIntervalMs: 20_000,
        reconnectDelayMs: 5_000,
    });
    return {
        connection,
        sockets,
        onChange,
        latest: () => sockets[sockets.length - 1],
        changeAddress: (value: string) => {
            address = value;
        },
    };
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("liveUpdatesUrl", () => {
    it("turns Mediamanager's address into the WebSocket address", () => {
        expect(liveUpdatesUrl("http://localhost:5173")).toBe("ws://localhost:5173/api/events");
        expect(liveUpdatesUrl("https://pi.local")).toBe("wss://pi.local/api/events");
    });
});

describe("createLiveConnection", () => {
    it("reports every change the server sends", async () => {
        const { connection, latest, onChange } = setup();
        await connection.connect();
        latest().onopen();

        latest().onmessage();
        latest().onmessage();

        expect(latest().url).toBe("ws://localhost:5173/api/events");
        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it("pings every 20 seconds, so Chrome keeps the service worker alive", async () => {
        const { connection, latest } = setup();
        await connection.connect();
        latest().onopen();

        vi.advanceTimersByTime(60_000);

        expect(latest().sent).toEqual(["ping", "ping", "ping"]);
    });

    it("opens only one connection when started twice", async () => {
        const { connection, sockets } = setup();

        await Promise.all([connection.connect(), connection.connect()]);
        await connection.connect();

        expect(sockets).toHaveLength(1);
    });

    it("reconnects after the connection dropped and reports what it missed", async () => {
        const { connection, sockets, latest, onChange } = setup();
        await connection.connect();
        latest().onopen();
        expect(onChange).not.toHaveBeenCalled();

        latest().onclose();
        await vi.advanceTimersByTimeAsync(5_000);
        latest().onopen();

        expect(sockets).toHaveLength(2);
        expect(onChange).toHaveBeenCalledOnce();
    });

    it("stops pinging a closed connection", async () => {
        const { connection, sockets, latest } = setup();
        await connection.connect();
        latest().onopen();
        const first = sockets[0];

        first.onclose();
        vi.advanceTimersByTime(4_000);

        expect(first.sent).toEqual([]);
    });

    it("moves to a new address", async () => {
        const { connection, sockets, latest, changeAddress } = setup();
        await connection.connect();
        latest().onopen();

        changeAddress("http://pi.local:8080");
        connection.reconnect();
        await vi.advanceTimersByTimeAsync(5_000);

        expect(sockets[0].closed).toBe(true);
        expect(latest().url).toBe("ws://pi.local:8080/api/events");
    });
});
