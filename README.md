# Mediamanager

Save YouTube videos in one place. Add a link first, then move it between
To-Watch and Watching. When marking it watched, add a description, artist,
at least one member, collaboration status, and a rating. Watched videos are grouped under
their artist by publication year. Manage artist genres and searchable member
rosters with active/former status. On save, Mediamanager checks the video's
YouTube page for English subtitles. When configured, the backend uses the
YouTube Data API for title, channel, and publication date, with page metadata
as a fallback. Every day at 6:00 the backend checks the videos that are not
watched yet and have no English subtitles, and sends one ntfy notification
per video when it finds them. Link cards can retry
metadata and subtitle lookup later.
Description and rating can be edited in Mediamanager.
A watched video must have a description, an artist, at least one member, and a rating from 1 to 10.

## Local development

Install dependencies once in each project, then start the backend and frontend
from the repository root:

```powershell
npm install
npm install --prefix mediamanager-backend
npm install --prefix mediamanager-web-app
npm run dev
```

The backend runs on port `3000` and the frontend on port `5173`. Vite proxies
`/api/*` (without the `/api` prefix) and `/health` to the backend. Run just one development
server with `npm run dev:backend` or `npm run dev:frontend`.

## Database setup

Create the backend environment file, set a local database password, and start
PostgreSQL:

```powershell
Copy-Item .\mediamanager-backend\.env.example .\mediamanager-backend\.env
# Edit .\mediamanager-backend\.env and replace the example password.
docker compose --env-file .\mediamanager-backend\.env --file .\mediamanager-backend\docker-compose.yml up -d db
```

The backend creates and updates the tables itself: on every start it applies
the migrations from `mediamanager-backend/drizzle/` that the database does not
have yet. The local database uses host port `5433` to avoid conflicts with
other local PostgreSQL services. Keep `.env` private; only commit
`.env.example`.

### Changing the database schema

1. Change `mediamanager-backend/src/db/schema.ts`.
2. Run `npm --prefix mediamanager-backend run db:generate`. It writes a new
   folder in `drizzle/` with the SQL; read it. For a rename it asks whether
   the column was renamed or replaced.
3. Restart the backend; it applies the migration, as it will on the Pi.
4. Commit the schema change together with the new `drizzle/` folder. CI fails
   if a schema change has no migration.

While still experimenting with a schema, `db:push` changes the local database
directly without a migration. Afterwards, restore the local database (e.g.
from a backup) before running `db:generate`, so the new migration is applied
and tested like on the Pi.

## Backups

Your Windows PC downloads a copy of the production database from the Pi once
a day after logon. The [backup guide](./scripts/backup/README.md) explains the
one-time setup, how to check and test backups, and how to restore them if the
Pi breaks.

## Tests and generated API types

Run both test suites from the repository root:

```powershell
npm test
```

Frontend tests use headless Chromium. Install the browser once if needed:

```powershell
npm --prefix mediamanager-web-app exec -- playwright install chromium
```

The backend contract is in `mediamanager-backend/openapi.yaml`. Regenerate the
frontend TypeScript types after changing it:

```powershell
npm run openapi:types
```

Regenerate the peer-dependency report after changing package manifests or lock
files:

```powershell
npm run deps:peers
```

## Commit messages

Follow the [commit message convention](./COMMIT_CONVENTION.md). VS Code
applies it to Copilot-generated commit messages as well.
