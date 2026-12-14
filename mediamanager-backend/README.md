# Mediamanager backend

## Configure the database

Create `.env` from the safe template and update the local database password:

```powershell
Copy-Item .env.example .env
```

The included Compose file starts PostgreSQL on host port `5433`. Start it and
initialize the schema:

```powershell
docker compose up -d db
npm install
npm run db:push
npm run dev
```

For existing databases, run `npm run db:push` after schema updates. Saved
watching videos now store their playback position in seconds, and notification
state is stored per video.

The API listens on `http://localhost:3000`. It exposes `/health`, `/artists`,
`/videos`, and `/albums`. Albums (incl. EPs and singles) are imported from the
unofficial YouTube Music API, which needs no key but may change without notice;
`GET /artists/{id}/discography` lists an artist's releases for importing. The
exact release date is read from the track descriptions through the YouTube Data
API when `YOUTUBE_API_KEY` is configured, otherwise only the year is saved.
Saved videos also expose `POST /videos/{id}/refresh` to retry the
metadata and subtitle lookup. Artists are a group, band, or solo artist, and saved
videos are assigned to a main artist. Artist members have searchable aliases
and an active/former roster status. For title, channel name, and publication
date, and duration, the backend uses the YouTube Data API when
`YOUTUBE_API_KEY` is configured, then falls back to YouTube page metadata.
Adding a YouTube channel retrieves its display name through the Data API when
available. If the API key is missing or the lookup fails, the channel handle or
ID from the URL is used as its name instead. Channel handles, channel IDs, and
legacy usernames are supported; custom `/c/` URLs are not resolvable through
this API and use the URL identifier as their name.
English subtitle availability is read from the same YouTube page. The API
metadata lookup can succeed even when the page cannot be fetched; in that case
the subtitle status remains unknown and does not prevent saving the video.
The backend checks saved videos at startup and every six hours, and sends one
ntfy notification per video when it first finds English subtitles. Configure
`NTFY_TOPIC` in `.env`; use a private topic and subscribe to it in the ntfy
app. `NTFY_SERVER` defaults to `https://ntfy.sh`.
Description is user-managed and optional until a video is marked `watched`,
which also requires an artist, at least one member, and a whole-number rating
from 1 to 10.
The `/health` endpoint reports the backend API and database status.
Videos without a timestamp are initially saved without artist/member details and
in `to-watch` status. A video with a YouTube timestamp is saved in `watching`
with that playback position. A video marked `watched` must have a non-empty
description, an artist, at least one member, and a whole-number rating from 1 to
10. Member and collaboration selections are saved with that update.
Videos and highlights can be tagged with keywords from the `keywords` table
(`/keywords`: list with usage counts, add, rename). Renaming a keyword also
updates every video and highlight. Deleting keywords is not possible for now,
until the existing videos are fully tagged. On startup the backend fills
an empty keywords table with the default keywords and adds any keyword that
videos or highlights use but the table is missing.
Existing category tables remain in the database schema so applying updates does
not delete previously saved category data; categories are no longer part of the
active API or frontend.

Set `YOUTUBE_API_KEY` to a server-side YouTube Data API key to enable API
metadata lookup. Restrict the key to the YouTube Data API in Google Cloud;
never expose it in the frontend or commit it. Keep `.env` private and commit
only `.env.example`.
