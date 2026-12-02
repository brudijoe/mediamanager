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
watching videos now store their playback position in seconds.

The API listens on `http://localhost:3000`. It exposes `/health`, `/artists`,
and `/links`. Saved links also expose `POST /links/{id}/refresh` to retry the
metadata and subtitle lookup. Artists can have an optional genre and saved
videos are assigned to a main artist. Artist members have searchable aliases
and an active/former roster status. For title, channel name, and publication
date, and duration, the backend uses the YouTube Data API when
`YOUTUBE_API_KEY` is configured, then falls back to Subchecker metadata and
YouTube page metadata.
It separately requests English subtitle availability from Subchecker's
non-persistent `POST /links/lookup` endpoint. A Subchecker outage marks
subtitle status as unavailable but does not prevent saving the video.
Description is user-managed and optional until a video is marked `watched`,
which also requires an artist, at least one member, and a whole-number rating
from 1 to 10.
The `/health` endpoint reports the backend, database, and Subchecker lookup
capability separately. It checks both Subchecker's `/health` endpoint and that
`POST /links/lookup` is available. A missing lookup route or Subchecker outage
is reported as degraded while Mediamanager stays usable. Deploy the Subchecker
version that provides `/links/lookup` before expecting subtitle availability.
Links without a timestamp are initially saved without artist/member details and
in `to-watch` status. A link with a YouTube timestamp is saved in `watching`
with that playback position. A video marked `watched` must have a non-empty
description, an artist, at least one member, and a whole-number rating from 1 to
10. Member and collaboration selections are saved with that update.
Videos can also be tagged with the predefined emotional keywords.
Existing category tables remain in the database schema so applying updates does
not delete previously saved category data; categories are no longer part of the
active API or frontend.

Set `SUBCHECKER_BASE_URL` to the Subchecker frontend proxy URL when it differs
from the default `http://192.168.0.9:5173`. Set `YOUTUBE_API_KEY` to a
server-side YouTube Data API key to enable API metadata lookup. Restrict the
key to the YouTube Data API in Google Cloud; never expose it in the frontend or
commit it. Keep `.env` private and commit only `.env.example`.
