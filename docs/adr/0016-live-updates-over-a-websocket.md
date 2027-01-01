# 0016: Live updates over a WebSocket

- **Status:** Accepted; the daily subtitle check is reported since [0054](./0054-daily-subtitle-check-stops-and-reports.md)
- **Date:** 2026-12-19

## Context

The Chrome extension ([0014](./0014-highlights-are-scenes-from-a-browser-extension.md))
and the app change the same data: highlights are sent and deleted on
YouTube, members and highlights are deleted in the app. Both keep what they
loaded (the app with `staleTime: Infinity`), so after a change on one side
the other showed old data until it was reloaded by hand. A delete of
something the other side had already deleted then failed with a 404.

The first attempt passed the change on through the browser: the background
of the extension told open Mediamanager tabs, a script in those tabs told the
background about saves in the app. Each link could fail without a trace, and
one did: Chrome did not show the extension the address of the Mediamanager
tab (`url: null`, although the extension had access to it), so it never
found the tab.

TanStack Query cannot close the gap on its own. It reloads when it is told
to; `broadcastQueryClient` only connects tabs of the same origin (YouTube and
Mediamanager are two), and the overlay does not use TanStack Query.

## Decision

- The server knows about every change, so it tells everyone: the backend
  keeps a WebSocket at `GET /events` to every open page of the app and to the
  extension. After every successful `POST`, `PUT`, `PATCH` or `DELETE` (one
  middleware, `announceChanges`) it sends `{"type":"changed"}` to all of them,
  no matter who made the change. The message carries no details.
- The app (`useLiveUpdates` in `RootLayout`) reloads all data except the
  health check on every message, and after a reconnect, because changes made
  while the connection was down were not reported.
- The extension's background keeps the connection (`lib/live-connection.ts`)
  and tells the open YouTube tabs, whose overlay reloads. Chrome ends an idle
  service worker after 30 s; since Chrome 116 WebSocket messages count as
  activity, so the background sends a ping every 20 s (the server ignores it).
  `EventSource` (Server-Sent Events) is not available in an extension's
  service worker, so both sides use a WebSocket.
- A delete that answers 404 counts as done in the app and in the extension:
  the item was already deleted elsewhere, and the reload removes it.

## Consequences

- Every page shows changes from the other side within a moment, including
  changes that are not highlights (members, status, keywords).
- A page also reloads after its own changes (once through its own
  invalidation, once through the message). That costs a few extra requests on
  the home network and keeps the code simple.
- nginx passes `/api/events` on as a WebSocket and keeps it open for an hour
  without messages; the pages reconnect when it closes. The end-to-end smoke
  test checks the switch to the WebSocket.
- Changes made without a request (the daily subtitle check, the music video
  backfill at startup) are not reported; pages show them after the next
  reload.
