# Mediamanager

Save YouTube videos in one place. Add a link first, then move it between
To-Watch and Watching. When marking it watched, add a description, artist,
at least one member, collaboration status, and a rating. Watched videos are grouped under
their artist by publication year. Manage artist genres and searchable member
rosters with active/former status. On save, Mediamanager checks the video's
YouTube page for English subtitles. When configured, the backend uses the
YouTube Data API for title, channel, and publication date, with page metadata
as a fallback. The backend periodically checks saved links and sends one ntfy
notification per video when it finds English subtitles. Link cards can retry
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
npm --prefix mediamanager-backend run db:push
```

The local database uses host port `5433` to avoid conflicts with other local
PostgreSQL services. Keep `.env` private; only commit `.env.example`.

## Local PostgreSQL backups

The scripts are grouped by task: `scripts/backup/create` contains setup and
backup commands; `scripts/backup/restore` contains export and restore-test
commands. See [the backup guide](./scripts/backup/README.md) for setup, manual
runs, scheduled backups, and the safe restore procedure.

On Windows, run these setup commands from the repository root in PowerShell
7.4 or later:
```powershell
Copy-Item .\.env.example .\.env
notepad .\.env
winget install --id restic.restic --exact
pwsh -File .\scripts\backup\create\register-mediamanager-backup-key.ps1
pwsh -File .\scripts\backup\create\initialize-mediamanager-backup.ps1
```

The helper scripts, configuration values, and restore steps are described in
the backup guide. The Pi must be reachable for a backup to succeed.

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
