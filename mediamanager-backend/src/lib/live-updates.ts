import { upgradeWebSocket } from '@hono/node-server';
import { createMiddleware } from 'hono/factory';

// Live updates (ADR 0016): every open page of the app and the Chrome
// extension keeps one WebSocket to GET /events. After every successful change
// the server tells all of them, no matter who made it, and each one reloads.

const listeners = new Set<() => void>();

/** Calls the listener after every change; returns the unsubscribe function. */
export function subscribeToChanges(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** For changes without a request, e.g. filling in data after the start. */
export function broadcastChanged() {
    listeners.forEach((listener) => listener());
}

const CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** After a successful POST, PUT, PATCH or DELETE every connected page hears about it. */
export const announceChanges = createMiddleware(async (context, next) => {
    await next();
    if (CHANGING_METHODS.has(context.req.method) && context.res.ok) {
        broadcastChanged();
    }
});

const CHANGED_MESSAGE = JSON.stringify({ type: 'changed' });

/**
 * GET /events. The extension sends a ping every 20 s, so Chrome keeps its
 * service worker (and the connection) alive; the server ignores it.
 */
export const liveEvents = upgradeWebSocket(() => {
    let unsubscribe: (() => void) | undefined;
    return {
        onOpen(_event, ws) {
            unsubscribe = subscribeToChanges(() => ws.send(CHANGED_MESSAGE));
        },
        onClose() {
            unsubscribe?.();
        },
    };
});
