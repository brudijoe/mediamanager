---
paths:
  - "mediamanager-web-app/src/**/*.{ts,tsx}"
---

# Data loading and errors (TanStack Query)

Errors are handled in **one place**, so a new page (e.g. a statistics page)
needs no error code of its own.

- **How it works:** `createQueryClient()` in `src/lib/query-client.ts` sets
  `throwOnError` for all queries, but only while a query has **no data yet**.
  The hook then throws, and `PageErrorBoundary` (around `<Outlet />` in
  `RootLayout`) replaces the page content with `QueryError` and "Try again".
  The header stays visible. The boundary resets on its own when the URL
  changes or the health check reports the backend and database online again.
  If data was already loaded and a later reload fails, nothing is thrown and
  the page keeps showing the old data.
- **Pages** (the main data of a route): handle only `isPending` (Skeleton)
  and the empty state. Do **not** check `isError` – the component never
  renders in that state, because the hook has already thrown.
  ```tsx
  const { data: albums = [], isPending } = useAlbums();
  ```
- **Dialogs and small side lists** (artist select in a dialog, keyword
  checkboxes, …): pass `{ throwOnError: false }` and show `isError` yourself
  as inline `text-sm text-destructive` with `role="alert"`. Otherwise a failed
  list inside a dialog would replace the whole page behind it. Query hooks
  that are used in dialogs accept this option, e.g.
  `useArtists({ throwOnError: false })`. With `throwOnError: false` you
  **must** show the error, or the user just sees an empty list.
- **Mutations** (save, delete, …) never throw to the boundary. Show
  `mutation.error.message` in the form (`FieldError`) as before.
- **Queries outside the page content** (e.g. in the header, like `useHealth`)
  must set `throwOnError: false`, because no boundary catches them there.
- **API functions** in `src/api/` throw `ApiError` (with the HTTP `status`)
  for failed responses, never a plain `Error`. The retry rule
  (`shouldRetryQuery`) and the "database is offline" hint depend on the
  status: 4xx is not retried, 5xx and network errors are retried once.
- **Tests** for a page do not need an error case; the error UI is tested once
  in `page-error-boundary.test.tsx`. Test the inline error only for
  components that use `throwOnError: false`.
