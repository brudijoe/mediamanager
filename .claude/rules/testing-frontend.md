---
paths:
  - "mediamanager-web-app/src/**/*.test.{ts,tsx}"
  - "mediamanager-web-app/src/testing/**"
---

# Frontend tests

- Frontend tests run with Vitest in headless Chromium
  (`@vitest/browser-playwright`). Test files sit next to the component
  (`*.test.tsx`).
- Test behavior, not styling: what the user sees, clicks, or hears, found by
  role and name. Do not assert layout utilities (`toHaveClass("px-3")`,
  `"h-7"`, `[&_…]` selectors); they break on every design change.
  `toHaveClass` is fine only for theme tokens that carry meaning, e.g. a
  status color (`text-success`) or `sr-only`.
- Tests that need the real CSS (sizes, hit testing, hover, computed colors)
  go into their own `*.layout.test.tsx` that imports `@/index.css` at the
  top, e.g. `video-card.layout.test.tsx`. Never import the CSS halfway through
  a file: it stays loaded for all later tests in that file. `setup.ts` puts
  `dark` on `<html>`, so the color tokens exist. Measure with
  `getBoundingClientRect()` / `getComputedStyle()`, and wait for dialog
  animations (`waitFor`, or `expect.poll` after a real browser hover).
- Tests that load, save, or delete data use **MSW** (Mock Service Worker)
  as a fake backend, so the real hooks and API functions run. Do not mock
  hooks (`vi.mock("@/hooks/…")`) or replace `fetch` for this.
  - Import `test` from `@/testing/msw/test` (starts the worker, resets
    handlers before and after each test) and add responses with
    `worker.use(...)`. Give every list the rendered components load a
    handler (e.g. an artist's page also loads the videos, a dialog the
    list it checks for duplicates), and add the backend before any `await`
    such as `page.viewport()`. A request that arrives after its test ended
    waits forever instead of failing; during a test a missing handler is
    still an `[MSW] Error`.
  - Locally Vitest hides the console output that CI prints (`[MSW] Error`,
    React Router warnings). Check for it with
    `npx vitest run --reporter=verbose`; a clean run prints no `stderr`.
  - Write handlers with the typed `http` from `@/testing/msw/http`: paths as
    in `openapi.yaml` (`/albums/{id}`, no `/api`), answers with
    `response(200).json(…)`. A handler that does not match the API then
    fails the type check.
  - Shared fake backends per area live in `src/testing/msw/`, e.g.
    `createAlbumBackend(albums)`: add `backend.handlers` to the worker; it
    remembers adds, deletes, and changes. For an error, put a single handler
    *before* them (the first match answers). Each `worker.use(...)` call puts
    its handlers in front of the earlier ones, so add such a handler *after*
    the call that adds the backend.
  - Render with `renderWithQueryClient` from
    `@/testing/render-with-query-client`. Check what the user sees after
    the reload, not which request was sent. When a component cannot show
    the result itself (e.g. it gets the album as a prop), check the
    backend's state instead: `backend.albums[0].status`.
  - Only when *what* is sent is the behavior (e.g. "only changed fields"),
    note the body in a handler before the backend that reads
    `request.clone().json()` and returns nothing, so the request goes on.
  - Data now arrives a moment after rendering. Wait for it (`findBy…`, or
    a control that is disabled while loading to become enabled) before
    clicking or checking. This matters most for "is not shown" checks,
    which always pass while the data is still loading. If the page shows
    no loading state, wait until `queryClient.isFetching()` is `0`.
  - Check a URL exactly (`expect(path.textContent).toBe("/artists/x/channels")`),
    never with `toHaveTextContent`: it matches a part, so a `waitFor` for
    `/channels` already passes on `/channels/8` before the page has moved
    (this made the channel delete test flaky under coverage).
  - Loading states use `delay("infinite")`. The worker is never stopped,
    because `stop()` would wait for such a request forever.
    A test of a running save or delete ("Deleting…") waits until its handler
    was called: the button changes before the request arrives, and a late one
    would change the data of the next test.
  - Mocking a hook or component (`vi.mock`) is fine only when it has
    nothing to do with what the test checks, e.g. the link list in the
    videos page toolbar test.
