# Mediamanager

Save YouTube videos and organize them by artist. Mediamanager has two parts
that work on the same data:

- **The web app** (phone and PC): the new videos of subscribed channels, the
  lists of videos and music, the artists with their members, channels and
  releases, and every detail page.
- **The Chrome extension "Mediamanager for YouTube"** (PC): the place where
  videos are watched. It edits a video's details and marks scenes as
  highlights right in YouTube's player, also in fullscreen, so watching
  needs no second window. See [the extension's chapter](#chrome-extension-mediamanager-for-youtube).

Both stay in step through the server: a change on one side shows up on the
other at once.

## Overview and subscriptions

The start page lists the new videos of the subscribed channels, one card per
artist. It is only for sorting: one click puts a video into To-Watch or
Watching, or dismisses it. Videos leave the list 30 days after their
publication, and Shorts never appear.

Every saved channel (except those on YouTube Music) can be subscribed to with
the bell on its page or on "Subscriptions", which the Overview links to. Each
subscription has its own rules ("Edit rules" on the channel's page):

1. A series set to "Show" is always shown. A series is a text in the video's
   title, e.g. "SIGNAL".
2. A series set to "Hide" is hidden.
3. Everything else is filtered by its length (5 to 50 minutes at first), all
   shown, or all hidden.

The channel's page lists the hidden videos with the reason, so a rule that
hides too much is noticed. After dismissing a video on the Overview,
"Hide series…" adds such a rule for its series.

The backend looks for new videos at 9:00, 12:00, 15:00, 18:00 and 21:00, and
right after subscribing. This needs the YouTube Data API key. The reasons for
all this are in
[ADR 0053](./docs/adr/0053-subscriptions-with-rules-per-channel.md).

## Videos

Add a link or pick a new video on the Overview, then move it between To-Watch
and Watching, both grouped by artist. When marking it watched, add an artist; members, collaboration
status, a rating from 6 to 10 and a description are optional (without one, the
YouTube title is shown). A video can also be skipped: watched, but deliberately
not rated. "Rewatch video" on a seen video's page opens it on YouTube and saves
each further time, so its page and the lists show how often it was watched
again: "1x" in bronze, "2x" in silver, from "3x" on in gold. A video that was
seen but is nothing special can be archived instead of deleted: it needs no
artist, appears in no list, and is kept with the day it was seen for a look
back on the year. Watched videos are grouped under their artist by publication
year.

Saved videos that belong together, e.g. the episodes of a series, can be linked: the video's page
lists them as "Related videos", oldest first. "Add related videos" searches the saved videos and
suggests those of the same channel with a similar title. YouTube playlists are not used
([ADR 0051](./docs/adr/0051-related-videos-as-a-group.md)).

When configured, the backend uses the YouTube Data API for title, channel,
and publication date, with page metadata as a fallback. On save it checks
the video's YouTube page for English subtitles, and every day at 6:00 it
checks the open videos that still have none and sends one ntfy notification
per video when it finds them. Video cards can retry metadata and subtitle
lookup later.

## Music and artists

Albums are imported from YouTube Music and their songs rated. Artists can be
filtered by type (group, band, solo) and have searchable member rosters with
active/former status. An artist can also be saved only for its music, without
members: "Add artist" needs just its YouTube Music link, type and gender. Songs that came from the PC say "Imported" until they are rated.

## Entertainment

Channels outside "Artists", e.g. shows. Only the channel is added, here or in
a video's details dialog ("Belongs to"); its saved videos appear on their own
and need no artist. Its rating is the average of
its rated videos; the channel's page lists them by the year they were
published, like for artists. Its videos have topics
(e.g. "movies"), which the channels can be filtered by. Adding a channel needs
the YouTube Data API key.

## Tags

Videos and highlights are tagged with words from three lists on the Tags page:
keywords (what happens between the people, for artists), topics (what an
Entertainment video is about) and moments (what happens in an Entertainment
highlight). Each tag has a page with everything that uses it.

## Chrome extension: Mediamanager for YouTube

The extension (`mediamanager-web-app/src/extension/`) is built from the web
app's code, so it shares its components, theme and API types. Why it exists
and how it looks is recorded in
[ADR 0014](./docs/adr/0014-highlights-are-scenes-from-a-browser-extension.md),
[0016](./docs/adr/0016-live-updates-over-a-websocket.md),
[0017](./docs/adr/0017-extension-edits-video-details.md),
[0020](./docs/adr/0020-extension-overlay-stays-out-of-the-way.md),
[0021](./docs/adr/0021-extension-overlay-moves-freely.md) and
[0022](./docs/adr/0022-extension-version-counted-from-commits.md).

### In the player

- **Three buttons** right of YouTube's time display, so play, volume and
  time stay together: "Start scene", "End scene" and "MM" (Mediamanager),
  which opens the overlay. Starting a scene plays the video and keeps the
  overlay closed; ending it pauses the video and opens the overlay to fill
  it in.
- **The overlay** lives inside the player, also in fullscreen. While
  watching it is a single line: "Video" and "Highlights (n)" in its header
  open one panel at a time. It is at most 624px wide and sits at the bottom
  left, so the video stays visible beside it.
- **Out of the way:** it is see-through while the mouse is elsewhere, so
  subtitles stay readable, and solid under the mouse and while typing; the
  button between the grip and close keeps it solid all the time. Dragging
  its header (anywhere but on a button) or the grip moves it freely inside
  the player (the grip's arrow keys too; a double-click puts it back at the
  bottom left). Place and background are kept for every video.

### Video details

"Video" edits the video like the app's details dialog: members (also of a
collaboration; each scene offers all of the artist's members), status, rating, keywords
and description, also as Watched with the same required fields. The details
are one row of buttons with their names only, with the save button at its
end; one opens below it at a time (the members first). The publication date
comes from YouTube; when it is missing, a link leads to the video's page in
Mediamanager. A video with a single highlight can take over its title as the
description ("Use highlight title").

### Highlights

"Highlights" lists the new scenes and the highlights already saved:

- A scene has start and end in one row, below it a row of buttons like a
  video's details: members, rating, keywords, description and thumbnail, one
  open at a time (the members first). Members and keywords fill the
  description until the user types their own. A scene collapses to one line.
- Every row plays from its start (up to its end), pauses or plays on; only
  the row that plays shows "Pause" and where the video stands, e.g.
  "20:19 / 20:30".
- Saved highlights are edited in their row (same fields as a scene, all
  closed at first) or deleted.
- Scenes are kept in the browser until they are sent, and they show up on
  YouTube's timeline. Sending saves them as highlights and adds the chosen
  members to the video (it removes none). New tags are added in
  Mediamanager.

A video that is not in Mediamanager yet is added when the details are saved
or the scenes are sent (as Watching).

### Known problem: the picture jumps after "Restart"

On some videos the picture jumps around for one or two seconds after a
highlight is started from its beginning. **Fix:** edit the highlight in the overlay and move
its start one second earlier, until it plays cleanly (18:27 → 18:26 was
enough for the video it was found on). The overlay says so, too, while a
saved highlight is edited.

It is no fault of the extension: Chrome's hardware decoding shows wrong
pictures after a jump to certain places of an H.264 video; YouTube's own
player does the same there. To check a video, right-click it and choose
"Stats for nerds": `avc1` under "Codecs" can be affected; with `av01` it was
not seen. These are mostly videos up to 2024 that YouTube has in HD only as
H.264. What was tried is in
[ADR 0050](./docs/adr/0050-jumping-picture-fixed-by-an-earlier-start.md).

### In step with the app

After every change, in the app or on YouTube, the server tells all open
Mediamanager pages and the overlay over a WebSocket, and they reload (e.g.
the video's page shows new highlights and members). Deleting something that
was already deleted on the other side counts as done.

```mermaid
flowchart LR
    subgraph chrome["Chrome on the PC"]
        subgraph tab["YouTube tab"]
            content["Content script<br/>buttons, timeline marks,<br/>overlay in a shadow root"]
        end
        background["Background<br/>(service worker)"]
        storage[("chrome.storage<br/>address, scenes not sent,<br/>overlay place")]
        options["Options page<br/>Dev / Pi address"]
    end
    app["Mediamanager<br/>(dev server or Pi)"]

    content <-->|"API requests and changes<br/>(chrome.runtime messages)"| background
    content <--> storage
    options --> storage
    background -->|"/api/*"| app
    app -->|"WebSocket /api/events:<br/>something changed"| background
```

The content script never calls the API itself: it runs in the YouTube page,
whose requests CORS would block, while the background may reach the
Mediamanager address the user allowed on the options page.

### Install

Build it and load it into Chrome once:

```powershell
npm --prefix mediamanager-web-app run build:extension
```

1. Open `chrome://extensions`, switch on "Developer mode".
2. "Load unpacked" and choose `mediamanager-web-app/dist-extension`.
3. The options page opens: click "Dev" (`http://localhost:5173`, `npm run
   dev`) or "Pi" (`http://192.168.0.9:5174`), or enter another address, and
   allow access. The same buttons switch between dev and production later;
   scenes not sent yet go to the address set when they are sent.

### Update and version

After a change, build again (or keep `npm --prefix mediamanager-web-app run watch:extension`
running) and press the reload icon on the extension's card. Open YouTube
tabs get the new overlay without a reload. Do not remove and add the
extension again: that deletes the scenes not sent yet and the access to
Mediamanager. The icons are drawn from `public/favicon.svg` during the build.

The build counts the version from the commits
(`mediamanager-web-app/scripts/extension-version.mjs`), so
`chrome://extensions` and the options page show which build is loaded, e.g.
"1.3.0". It started at 1.0.0; every later commit that changes a
file of the extension's bundles (also shared app code the overlay uses)
raises it by its type: `feat` the minor number, a breaking change (`!`) the
major number, anything else the patch number (1.0.0 → 1.0.1 for a `fix`,
→ 1.1.0 for a `feat`). Nothing has to be bumped by hand.

## Architecture

Why things are built the way they are is recorded in the
[architecture decisions](./docs/adr/README.md).

### Runtime

Everything runs on a Raspberry Pi in the home network; it is not reachable
from the internet. The web app and the extension talk to the same backend
and both listen on the WebSocket, so a change on one side reloads the other.

```mermaid
flowchart LR
    browser["Web app in a browser<br/>(phone or PC)"]
    extension["Chrome extension<br/>in YouTube's player (PC)"]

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

    browser -->|"page, /api/*, /health,<br/>WebSocket /api/events"| frontend
    extension -->|"/api/*,<br/>WebSocket /api/events"| frontend
    frontend -->|"/api/* without prefix, /health,<br/>/events"| backend
    backend -->|"SQL, migrations at startup"| db
    backend -->|"video and album metadata,<br/>new videos five times a day,<br/>subtitle check daily at 6:00"| youtube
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

    chrome["Chrome on the PC<br/>(extension, unpacked)"]

    pc -->|"git push"| github
    github --> actions
    actions -->|"only when CI is green"| ghcr
    pc -->|"npm run deploy<br/>(Ansible in WSL)"| pi
    ghcr -->|"docker pull"| pi
    pi -->|"pg_dump over SSH, daily"| backup
    pc -->|"npm run build:extension,<br/>reload on chrome://extensions"| chrome
```

The Pi gets only the app and the backend. The extension is built on the PC
and reloaded in Chrome; when it needs a change of the API, deploy the
backend first.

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
    youtube_channels ||--o{ youtube_channel_members : ""
    members ||--o{ youtube_channel_members : ""
    artists |o--o{ videos : "assigned to"
    entertainment_channels |o..o{ videos : "same YouTube channel id"
    youtube_channels }o..o| subscriptions : "same YouTube channel id"
    entertainment_channels |o..o| subscriptions : "same YouTube channel id"
    subscriptions ||--o{ subscription_series : "shows or hides"
    subscriptions ||--o{ new_videos : "finds"
    video_groups |o--o{ videos : "belong together"
    videos ||--o{ video_members : ""
    members ||--o{ video_members : ""
    videos ||--o{ video_highlights : "has"
    videos ||--o{ video_rewatches : "watched again"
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
        boolean isMusicOnly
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
        text youtubeChannelId
    }
    youtube_channel_members {
        int channelId PK, FK
        int memberId PK, FK
    }
    entertainment_channels {
        int id PK
        text name
        text youtubeChannelId UK
        text status
    }
    videos {
        int id PK
        text url UK
        int artistId FK
        int groupId FK
        text channelId
        text status
        timestamp watchedAt
        boolean englishSubtitles
        text_array keywords
    }
    video_groups {
        int id PK
    }
    video_rewatches {
        int id PK
        int videoId FK
        timestamp watchedAt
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
        text_array groups
    }
    albums {
        int id PK
        int artistId FK
        text youtubeBrowseId UK
        text status
        timestamp listenedAt
    }
    album_tracks {
        int id PK
        int albumId FK
        int position
        boolean fromPc
    }
    subscriptions {
        text youtubeChannelId PK
        text everythingElse
        int minSeconds
        int maxSeconds
    }
    subscription_series {
        int id PK
        text youtubeChannelId FK
        text name
        text action
    }
    new_videos {
        text youtubeVideoId PK
        text youtubeChannelId FK
        int durationSeconds
        timestamp dismissedAt
        boolean englishSubtitles
        timestamp subtitleCheckedAt
        boolean subtitleCheckFailed
        timestamp refreshAvailableAt
    }
    backups {
        int id PK
        timestamp finishedAt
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
4. Check the diagram under [Database](#database): add new tables and
   relations, and update changed keys and columns.
5. Commit the schema change together with the new `drizzle/` folder. CI fails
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

## Code check

After a large feature, `/code-check` in Claude Code looks for copied code, own solutions
that a library already has, logic that belongs in the backend, tests without use and outdated
dependencies. `/code-check all` checks the whole app. It fixes small things and asks before larger ones; the
results are in [docs/code-checks.md](./docs/code-checks.md).

## Commit messages

Follow the [commit message convention](./COMMIT_CONVENTION.md). VS Code
applies it to Copilot-generated commit messages as well.
