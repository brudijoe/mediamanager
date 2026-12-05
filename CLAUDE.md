# CLAUDE.md

Mediamanager saves YouTube videos and organizes them by artist. See
[README.md](./README.md) for the feature overview and setup.

## Project layout

- `mediamanager-backend/` – Hono + Drizzle (PostgreSQL) API. Contract lives in
  `openapi.yaml`.
- `mediamanager-web-app/` – React 19 + Vite + Tailwind v4 + shadcn (`base-nova`
  style, built on **Base UI**, not Radix). TanStack Query for server state,
  React Router for routing.
  - `src/components/ui/` – shadcn components. Do not hand-edit; add new ones
    with `npx shadcn@latest add <name>`.
  - `src/routes/` – one folder per route; page-specific components live next to
    their page.
  - `src/pages/` – older components, still in use (link list/card). New code
    goes into `src/routes/`.
  - `src/api/generated/openapi.d.ts` – generated, never edit by hand.
- `scripts/backup/` – PowerShell backup/restore for the local database.

## Commands (from the repository root)

| Task | Command |
| --- | --- |
| Start backend + frontend | `npm run dev` |
| All tests | `npm test` |
| Frontend tests only | `npm --prefix mediamanager-web-app run test:run` |
| Backend tests only | `npm --prefix mediamanager-backend test` |
| Frontend lint | `npm --prefix mediamanager-web-app run lint` |
| Type check / build | `npm --prefix mediamanager-web-app run build` |
| Regenerate API types | `npm run openapi:types` (after changing `openapi.yaml`) |

## Rules

1. The code should be easy to understand, even for a junior developer.
   Prefer small components and plain `if` statements over clever one-liners
   or nested ternaries.
2. Code, identifiers, and comments are in English. Short comments are great.
   - Good comments explain **why** something was done, not **what** the code
     does.
3. When you implement something, run the tests, add tests for the new
   behavior, and verify they pass. Run lint and the type check as well.
4. Frontend: always use what already exists, e.g. shadcn components from
   `src/components/ui/`. If something is missing and could be built with
   shadcn, **ask for permission first** before adding or building it.
5. Commit messages follow [COMMIT_CONVENTION.md](./COMMIT_CONVENTION.md)
   (scopes: `auth`, `api`, `ui`, `navigation`). Only commit when asked.
6. When the backend API changes, update `openapi.yaml`, regenerate the types,
   and keep frontend and backend in sync.

## Frontend design conventions

These keep the pages consistent. Follow them for new code and when touching
old code.

- **Colors:** use theme tokens only (`text-muted-foreground`, `bg-muted`,
  `text-destructive`, `text-primary`, …). No raw Tailwind palette colors like
  `text-blue-600` or `bg-green-100` – they ignore dark mode and the theme.
- **Status labels / tags:** use `Badge` with its variants instead of
  hand-styled `<span>`s.
- **Headings:** `h1` = page title (`text-3xl font-bold tracking-tight`),
  `h2` = section (`text-xl font-semibold`), `h3` = card/sub-section
  (`text-lg font-semibold`). One `h1` per page.
- **Page header:** title + muted description on the left, primary action
  (`Button size="sm"` with icon) on the right – see `routes/videos/videos-page.tsx`.
- **Spacing:** pages and sections use `space-y-6`; lists/grids use `gap-3`.
  Do not add extra padding (`p-6`) around page content – `RootLayout` already
  provides it.
- **Empty states:** use `EmptyState` from `@/components/common/empty-state`
  (built on shadcn's `Empty`) for pages and sections, e.g.
  `<EmptyState icon={Video} title="No videos yet" />`. Icons: `Video` /
  `Users` / `Sparkles` for missing content, `SearchX` for "no search results",
  `CircleAlert` for "not found", `Construction` for placeholders. Small hints
  inside an already bordered box (table row, dialog) stay plain
  `text-sm text-muted-foreground` text.
- **Loading and error states:** loading with `Skeleton`, errors as
  `text-sm text-destructive`. Always set `role="status"` / `role="alert"`.
- **Base UI triggers:** `DialogTrigger`, `DialogClose`, `HoverCardTrigger`, …
  already render a `<button>`. Never nest a `<Button>` inside them; pass it via
  the `render` prop instead:
  `<DialogTrigger render={<Button size="sm">Add</Button>} />`.
  If you use a render *function*, forward its props
  (`render={(props) => <Button {...props} />}`), otherwise click handlers are
  lost.
- **Links:** do not put a `Button` inside a `Link` (nested interactive
  elements). Style the link, or use `<Button render={<Link to="…" />}>`.
- Use `cn()` from `@/lib/utils` to combine class names instead of template
  strings.

## Testing

- Frontend tests run with Vitest in headless Chromium
  (`@vitest/browser-playwright`). Test files sit next to the component
  (`*.test.tsx`).
- Backend tests use `node --test` via `tsx`; new test files must be added to
  the `test` script in `mediamanager-backend/package.json`.
