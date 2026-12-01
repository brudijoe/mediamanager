# Mediamanager

Save YouTube videos in one place. Add a link first, then move it between
To-Watch and Watching. When marking it watched, add a description, artist,
at least one member, collaboration status, and a rating. Watched videos are grouped under
their artist by publication year. Manage artist genres and searchable member
rosters with active/former status. On save, Mediamanager asks Subchecker for
English-subtitle availability without adding the video to Subchecker's list.
When configured, the backend uses the YouTube Data API for title, channel, and
publication date, with page metadata as a fallback. Link cards can retry this
metadata and subtitle lookup later, for example after Subchecker has recovered.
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
`/artists`, `/links`, and `/health` to the backend. Run just one development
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

The local database uses host port `5433`, avoiding a conflict with Subchecker.
Keep `.env` private; only commit `.env.example`.
The backend uses `SUBCHECKER_BASE_URL` to reach Subchecker through its
Raspberry Pi frontend proxy. The default is `http://192.168.0.9:5173`.

## Local PostgreSQL backups

The local backup scripts create a PostgreSQL custom-format dump on the Pi,
transfer it over SSH, and store it in a local Restic repository under the
backup root configured in `.env`. Temporary dumps are removed after a
successful backup; failed dumps are kept in the `staging` subdirectory for
investigation. The dedicated SSH key is restricted to the database dump
command, which expects the remote container to be named `mediamanager-db`.

The job keeps 7 daily, 4 weekly, and 12 monthly snapshots. After setup, it can
run daily at 03:00 and at Windows logon, so a run missed while the PC is off is
retried when you next sign in. Backups run at most once per calendar day; use
`-Force` for an additional manual backup. The Pi must be reachable for the dump
to succeed.

On Windows, install Restic and initialize the local repository from the
repository root in PowerShell 7.4 or later. This version is required to preserve
the binary PostgreSQL dump when redirecting SSH output:

```powershell
Copy-Item .\.env.example .\.env
notepad .\.env
winget install --id restic.restic --exact
pwsh -File .\scripts\backup\register-mediamanager-backup-key.ps1
pwsh -File .\scripts\backup\initialize-mediamanager-backup.ps1
pwsh -File .\scripts\backup\backup-mediamanager.ps1
pwsh -File .\scripts\backup\test-mediamanager-restore.ps1
pwsh -File .\scripts\backup\register-mediamanager-backup-task.ps1
```

Set `MEDIAMANAGER_SSH_TARGET`, `MEDIAMANAGER_SSH_KEY_PATH`, and
`MEDIAMANAGER_BACKUP_ROOT` in `.env` to the Pi's SSH target, dedicated private
key path, and the local directory where the Restic repository should live. The
example key path expands `%USERPROFILE%` to the current Windows profile. The
`.env` file is ignored by Git; commit `.env.example` only. Initialization saves
the settings under `%LOCALAPPDATA%\MediamanagerBackup` for scheduled runs and
creates a dedicated ntfy topic. Subscribe to that topic in the ntfy app to
receive backup results.

Save the Restic password in a separate password manager; its DPAPI-protected
local copy is tied to the current Windows account. Run a real restore test
after the first successful backup and periodically afterward. To force an
additional snapshot on a day with an earlier successful run, use
`pwsh -File .\scripts\backup\backup-mediamanager.ps1 -Force`.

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
