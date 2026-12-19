# Mediamanager

Save YouTube videos in one place. Add a link first, then move it between
To-Watch and Watching. When marking it watched, add a description, artist,
at least one member, collaboration status, and a rating. Watched videos are grouped under
their artist by publication year. Filter artists by type (group, band, solo) and manage searchable member
rosters with active/former status. On save, Mediamanager checks the video's
YouTube page for English subtitles. When configured, the backend uses the
YouTube Data API for title, channel, and publication date, with page metadata
as a fallback. Every day at 6:00 the backend checks the videos that are not
watched yet and have no English subtitles, and sends one ntfy notification
per video when it finds them. Video cards can retry
metadata and subtitle lookup later.
Description and rating can be edited in Mediamanager.
A watched video must have a description, an artist, at least one member, and a rating from 1 to 10.

## Architecture

Why things are built the way they are is recorded in the
[architecture decisions](./docs/adr/README.md).

### Runtime

Everything runs on a Raspberry Pi in the home network; it is not reachable
from the internet.

```mermaid
flowchart LR
    browser["Browser<br/>(phone or PC)"]

    subgraph pi["Raspberry Pi (Docker)"]
        frontend["mediamanager-frontend<br/>nginx + React app<br/>port 5174"]
        backend["mediamanager-backend<br/>Hono API<br/>port 3000"]
        db[("mediamanager-db<br/>PostgreSQL 16")]
    end

    subgraph internet["Internet"]
        youtube["YouTube<br/>watch page, Data API,<br/>YouTube Music"]
        ntfy["ntfy.sh"]
    end

    phone["Phone<br/>(ntfy app)"]

    browser -->|"page, /api/*, /health"| frontend
    frontend -->|"/api/* without prefix, /health"| backend
    backend -->|"SQL, migrations at startup"| db
    backend -->|"video and album metadata,<br/>subtitle check daily at 6:00"| youtube
    backend -->|"English subtitles found"| ntfy
    ntfy --> phone
```

### Deploy and backups

```mermaid
flowchart LR
    pc["Windows PC"]
    github["GitHub<br/>main branch"]
    actions["GitHub Actions<br/>CI, then ARM64 images"]
    ghcr[("ghcr.io")]
    pi["Raspberry Pi"]
    backup[("Daily database dumps<br/>on the PC")]

    pc -->|"git push"| github
    github --> actions
    actions -->|"only when CI is green"| ghcr
    pc -->|"npm run deploy<br/>(Ansible in WSL)"| pi
    ghcr -->|"docker pull"| pi
    pi -->|"pg_dump over SSH, daily"| backup
```

### Database

Only keys and the most important columns; all columns are in
[`schema.ts`](./mediamanager-backend/src/db/schema.ts). Dashed lines are not
foreign keys: videos and highlights store keyword names in a `text[]` column.
The legacy tables `main_categories`, `categories` and `sub_categories` are
no longer used and are left out.

```mermaid
erDiagram
    artists ||--o{ members : "has"
    idols |o--o{ members : "is"
    artists ||--o{ youtube_channels : "has"
    artists |o--o{ videos : "assigned to"
    videos ||--o{ video_members : ""
    members ||--o{ video_members : ""
    videos ||--o{ video_highlights : "has"
    video_highlights ||--o{ video_highlight_members : ""
    members ||--o{ video_highlight_members : ""
    artists |o--o{ albums : "assigned to"
    albums ||--o{ album_tracks : "has"
    videos }o..o{ keywords : "names in keywords[]"
    video_highlights }o..o{ keywords : "names in keywords[]"

    artists {
        int id PK
        text name UK
        text type
        text status
    }
    idols {
        int id PK
        text name
    }
    members {
        int id PK
        int artistId FK
        int idolId FK
        text name
    }
    youtube_channels {
        int id PK
        int artistId FK
        text url
        text type
    }
    videos {
        int id PK
        text url UK
        int artistId FK
        text status
        boolean englishSubtitles
        text_array keywords
    }
    video_members {
        int videoId PK, FK
        int memberId PK, FK
    }
    video_highlights {
        int id PK
        int videoId FK
        int positionSeconds
        int endSeconds
        text_array keywords
    }
    video_highlight_members {
        int highlightId PK, FK
        int memberId PK, FK
    }
    keywords {
        int id PK
        text name UK
    }
    albums {
        int id PK
        int artistId FK
        text youtubeBrowseId UK
        text status
    }
    album_tracks {
        int id PK
        int albumId FK
        int position
    }
```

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

`npm run dev` first starts Docker Desktop (if it is not running) and the
database container (`scripts/start-database.mjs`). If the database is still
not reachable, the backend waits for it and starts on its own once it answers.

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

The end-to-end smoke test builds the Docker images, starts PostgreSQL, backend
and frontend with an empty database, and checks through nginx that they work
together (migrations, `/api` proxy, app routes, database). It needs Docker
and runs in Git Bash or Linux; CI runs it as well:

```bash
bash e2e/smoke-test.sh
```

The backend contract is in `mediamanager-backend/openapi.yaml`. Regenerate the
frontend TypeScript types after changing it:

```powershell
npm run openapi:types
```

## Commit messages

Follow the [commit message convention](./COMMIT_CONVENTION.md). VS Code
applies it to Copilot-generated commit messages as well.
