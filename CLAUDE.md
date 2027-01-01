# CLAUDE.md

Mediamanager saves YouTube videos and organizes them by artist. See
[README.md](./README.md) for the feature overview and setup.

The detailed rules are in `.claude/rules/`. Each file names the paths it is for and loads on its own once a
matching file is read. **Before you create or plan something in an area without having read a file there,
read its rules first:**

| File | For |
| --- | --- |
| `design.md` | Every component: colors, badges, buttons, icons, sizes, dialogs, messages, spacing, screens |
| `design-artists.md` | Pages of an artist, member, album, video or channel |
| `design-entertainment.md`, `design-overview.md`, `design-tags.md`, `design-system.md` | These pages (Overview with Subscriptions) |
| `data-loading.md` | Loading, saving and errors with TanStack Query |
| `testing-frontend.md` | Frontend tests (MSW, layout tests) |
| `coverage.md` | Coverage history and minimums |
| `extension.md` | The Chrome extension |

A new rule goes into the file of its area; here stays only what every task needs.

## Project layout

- `mediamanager-backend/` – Hono + Drizzle (PostgreSQL) API. Contract lives in
  `openapi.yaml`. Request bodies are checked with a Zod schema through
  `jsonBody(schema, message)` from `src/lib/validation.ts`; read them with
  `context.req.valid('json')`, never with `context.req.json()`.
  Schema changes need a migration: change `src/db/schema.ts`, run
  `npm --prefix mediamanager-backend run db:generate`, check the data model
  (the `erDiagram` under "Database") in `README.md`, and commit the new
  `drizzle/` folder. The backend applies migrations at startup
  (`src/db/migrate.ts`); never edit a migration that is already committed.
- `mediamanager-web-app/` – React 19 + Vite + Tailwind v4 + shadcn (`base-nova`
  style, built on **Base UI**, not Radix). TanStack Query for server state,
  React Router for routing.
  - `src/components/ui/` – shadcn components. Do not hand-edit; add new ones
    with `npx shadcn@latest add <name>`. Check for drift with
    `npx shadcn add <name> --dry-run --diff`. Known exceptions:
    `checkbox.tsx` (minus icon for the indeterminate state, re-apply after
    an update) and `scroll-area.tsx` (registry's unused `React` import
    removed for the type check).
  - `src/routes/` – one folder per route; page-specific components live next to
    their page.
  - `src/pages/` – older components, still in use (video list/card). New code
    goes into `src/routes/`.
  - `src/api/generated/openapi.d.ts` – generated, never edit by hand.
  - `src/api/` – API functions call the backend through `api` from
    `src/api/client.ts` (openapi-fetch, typed from `openapi.yaml`, ADR 0031)
    and wrap the call in `request(…, "Failed to …")`, which throws `ApiError`.
    Never call `fetch` directly there.
  - `src/extension/` – the Chrome extension "Mediamanager for YouTube", see `.claude/rules/extension.md`. Never set
    `version` in its `manifest.json` by hand: the commit type of an extension change decides it.
- `docs/adr/` – architecture decision records (home network only, dark mode
  only, nothing deleted for artists/members, only unused keywords deleted, migrations, subtitle check source, subtitle
  schedule, deploy, music from YouTube Music, skipped songs, stored member and channel pictures, music video marker, subtitles only for Korean videos, highlights as scenes from a browser extension, live updates over a WebSocket, video details in the extension, watched videos need only artist and description, videos rated 1–10 or skipped, extension overlay out of the way of the video, overlay moves freely, extension version counted from the commits, description starts as the YouTube title, description optional, video takes over its only highlight's title, highlights rated 1–10 without skip, highlight pictures from the video, no picture possible for protected videos, System page for the developer, backups reported by the PC, typed API client from openapi.yaml, member channels linked to members, first watched and listened date saved, seen videos archived without an artist, entertainment channels rated by their videos, keywords belong to groups, Entertainment years by publication, one Tags page with keywords, topics and moments, rewatches and ratings from 6 to 10, contract end estimated from the debut, overall ratings from the backend, imported songs from the PC, artists saved only for their music, derived values from the backend, music-only artists shown with the others, videos find the artist's channel by its YouTube id, tag usage per kind from the backend, artists with members can be music only, artist counts from the backend, jumping picture after "Restart" fixed by an earlier start, related videos as a group, as little logic as possible in the frontend, new videos from subscriptions with rules per channel, daily subtitle check stops when throttled and reports its results, member counts, keywords and related artists from the backend, open videos and albums shown by artist). Read the matching record before changing what it covers;
  a changed decision gets a new record.
- `.claude/skills/code-check/` – the instruction for the code check, started by the
  user with `/code-check`, usually after a large feature. Its results and the
  suggestions that were turned down are in `docs/code-checks.md`.
- `scripts/deploy.sh` – started by `npm run deploy`; runs only the
  `mediamanager` part of the Ansible playbook from the homelab repo. Setting
  up a new Pi needs the full playbook (see the homelab README).
- `.github/workflows/ci.yml` – tests (with coverage minimums), lint, type check, knip, a check that
  `openapi.d.ts` matches `openapi.yaml`, and the end-to-end smoke test
  (`e2e/`: whole stack in Docker, checked with curl, no YouTube calls). Runs on pull requests and other
  branches; on `main` it is called by `docker-images.yml`.
- `.github/workflows/docker-images.yml` – runs `ci.yml` first, then builds
  the ARM64 Docker images on every push to `main` and pushes them to
  `ghcr.io`; the Pi only pulls them. Wait for this run to finish (green)
  before `npm run deploy`.
- `.github/workflows/coverage-history.yml` – every Sunday evening: runs
  `ci.yml` and commits the week's coverage to `main` (see `.claude/rules/coverage.md`).
- `scripts/backup/` – PowerShell scripts that download daily database dumps
  from the Pi and report each finished backup to the app
  (`POST /api/system/backups`, ADR 0030), shown on System › Backup and in
  the header's status dot. The restore to the Pi is a playbook in the homelab repo
  (`restore-mediamanager.yml`).

## Commands (from the repository root)

| Task | Command |
| --- | --- |
| Start backend + frontend | `npm run dev` |
| All tests | `npm test` |
| Frontend tests only | `npm --prefix mediamanager-web-app run test:run` |
| Frontend coverage report (HTML in `mediamanager-web-app/coverage/`) | `npm --prefix mediamanager-web-app run test:coverage` |
| Backend tests only | `npm --prefix mediamanager-backend test` |
| Backend coverage report (table in the terminal) | `npm --prefix mediamanager-backend run test:coverage` |
| End-to-end smoke test (Docker, Git Bash) | `bash e2e/smoke-test.sh` |
| Frontend lint | `npm --prefix mediamanager-web-app run lint` |
| Type check / build | `npm --prefix mediamanager-web-app run build` |
| Build the Chrome extension (into `mediamanager-web-app/dist-extension/`) | `npm --prefix mediamanager-web-app run build:extension` |
| Script tests (coverage helpers, extension version) | `node --test scripts/ mediamanager-web-app/scripts/` |
| Unused files/exports/dependencies | `npm run knip` (both) or `npm --prefix <package> run knip` |
| Regenerate API types | `npm run openapi:types` (after changing `openapi.yaml`) |
| Deploy to the Pi | `npm run deploy` (runs the homelab Ansible playbook in WSL Debian; the homelab repo must sit next to this one) |

## Rules

1. The code should be easy to understand, even for a junior developer.
   Prefer small components and plain `if` statements over clever one-liners
   or nested ternaries.
2. Code, identifiers, and comments are in English. Short comments are great.
   - Good comments explain **why** something was done, not **what** the code
     does.
3. When you implement something, run the tests, add tests for the new
   behavior, and verify they pass. Run lint and the type check as well.
   After deleting, moving, or renaming code, also run `npm run knip` so no
   dead code is left behind. Treat its findings as hints: check each one
   before deleting anything, and never run `knip --fix` blindly. Config lives
   in `knip.jsonc` in each package.
4. Frontend: always use what already exists, e.g. shadcn components from
   `src/components/ui/`. If something is missing and could be built with
   shadcn, **ask for permission first** before adding or building it.
   **New features complement the existing design:** first find the page that
   already shows the same kind of thing for the same task (an overview is short
   rows, not large cards) and use its layout, controls, icons and texts, then
   compare screenshots of both pages. No second look for something the app
   already shows.
5. Commit messages follow [COMMIT_CONVENTION.md](./COMMIT_CONVENTION.md)
   (scopes: `auth`, `api`, `ui`, `navigation`). Only commit when asked.
6. When the backend API changes, update `openapi.yaml`, regenerate the types,
   and keep frontend and backend in sync.
7. It is important to consider a simple mobile design. Build mobile-first
   (base classes for small screens, `sm:`/`md:` for larger ones), let long
   text wrap (`min-w-0`, `break-words`), and avoid layouts that need
   horizontal scrolling.
   Measures and target screens (phone 432px, desktop 1920px) are in `.claude/rules/design.md`.
8. **As little logic as possible in the frontend (ADR 0052).** The backend
   decides, the app shows. Before writing a rule in the app or the extension, ask:
   "Would another client need the same answer?" If yes, it belongs in the
   backend, with its test, and the API delivers the finished result.
   - **Backend:** what saved data means, who belongs together, counts, averages,
     matching, suggestions, the order when it has a meaning (e.g. episodes), and what else changes
     when something is saved.
   - **Frontend:** texts, colors, layout, what is open or typed, and searching,
     filtering, sorting or grouping the loaded list for display, by values the
     backend delivers.
   - A missing value is a reason to extend the API (rule 6), not to
     calculate it in the app. When touching old code that breaks this rule,
     say so and suggest moving it.
   - Check this before you call a feature done, not only when asked.

## Testing

- Backend tests use `node --test` via `tsx`; new test files must be added to
  `test:unit` or `test:db` in `mediamanager-backend/package.json` (`npm test`
  runs both).
  - Tests that touch the database go into `test:db`. They run against
    **PGlite** (in-memory Postgres with the real migrations):
    `src/testing/test-database.ts` is preloaded and replaces `db`. Call
    `beforeEach(resetTestDatabase)`, add data with `testDb`, call the route
    with `app.request(...)`, and check the response and the saved rows.
    Example: `src/keywords.test.ts`.
  - Do not mock Drizzle with fake rows (`t.mock.method(db, …)`): such mocks
    only check the shape of the query chain and hid a real bug once (wrapped
    error codes). A `db` mock is fine only to simulate an outage (PGlite
    cannot go offline) or to fail a test when the database is called at all.
