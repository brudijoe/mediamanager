# Music – implementation plan

Albums (incl. EPs and singles) are imported from YouTube Music and organized by
artist, similar to videos. Each phase is runnable and testable on its own.

## Decisions

- **Source:** the unofficial YouTube Music API (`music.youtube.com/youtubei/v1`,
  client `WEB_REMIX`). No login, no key, no quota. It may break when YouTube
  changes the format – parsers are tested against saved fixtures.
- **Exact release date:** YouTube Music only returns the year. The date is read
  from the "Released on: YYYY-MM-DD" line of the first auto-generated track via
  the official YouTube Data API. If that fails, only the year is shown.
- **Status:** `to-listen` → `listening` → `listened` (like
  `to-watch` → `watching` → `watched`).
- **Artist:** set immediately when importing from the artist page; when adding
  via a playlist link it is assigned on "listened", like videos.
- **Album rating:** not stored. Average of all rated tracks, unrated tracks are
  ignored, rounded normally to one decimal (7.44 → 7.4, 7.45 → 7.5). `null` if
  no track is rated.
- **Tracks:** can be deleted (e.g. remixes). `position` keeps the original
  number (1, 2, 4 after deleting track 3).
- **Not included:** members per track, featured artists, collaborations
  (one album = one artist).
- **Play button:** one button that opens the track on YouTube Music. Only the
  `videoId` is stored, so a YouTube link can be added later.
- **Dates:** `Intl.DateTimeFormat('de-DE')` → `25.11.2026`, no date library.

## Data model

```
albums
  id, artistId (nullable, set null), artistName, youtubeArtistChannelId,
  title, type ('album' | 'ep' | 'single'), releaseDate (nullable),
  releaseYear, coverUrl, youtubeBrowseId (unique, MPREb_…),
  youtubePlaylistId (OLAK5uy_…), status (default 'to-listen'), timestamps

album_tracks
  id, albumId (cascade), position, title, videoId, durationSeconds,
  rating (1–10, nullable), timestamps
  unique (albumId, position)
```

Derived, not stored: track count, total duration, album rating, the artist's
release count, years on the artist music page.

## Phase 1 – Backend foundation (done)

- `albums` and `album_tracks` in `src/db/schema.ts`, then `npm run db:push`.
- `src/lib/youtube-music.ts`:
  - `parseAlbumLink(url)` – playlist (`OLAK5uy_…`) or album (`MPREb_…`) ID.
  - `resolveAlbumFromPlaylist(playlistId)` – `OLAK5uy_…` → `MPREb_…`.
  - `fetchAlbum(browseId)` – title, type, year, artist, cover, tracks.
  - `fetchDiscography(channelId)` – albums and singles/EPs.
- Release date via the YouTube Data API (`fetchReleaseDate(videoId)`).
- Tests against JSON fixtures of real responses (no network).

## Phase 2 – Backend API (done)

`src/albums.ts`, `openapi.yaml`, `npm run openapi:types`.

| Endpoint | Purpose |
| --- | --- |
| `GET /albums` | all albums incl. tracks |
| `GET /albums/{id}` | one album |
| `POST /albums` | create from `{ url }` or `{ browseId, artistId }` |
| `PATCH /albums/{id}` | `status`, `type`, `releaseDate`, `artistId` |
| `DELETE /albums/{id}` | delete album and its tracks |
| `PATCH /albums/{id}/tracks/{trackId}` | `rating` (1–10 or `null`) |
| `DELETE /albums/{id}/tracks/{trackId}` | delete a track |
| `GET /artists/{id}/discography` | releases from YouTube Music, flagged if already imported |

- Responses include `trackCount`, `totalDurationSeconds`, `rating`.
- Duplicate `browseId` → `409`. Different playlist links can lead to the same
  album, so duplicates are detected by `browseId`, not by playlist ID.
- `DELETE /artists/{id}` currently only refuses artists with saved links
  (`409`). Extend the check to albums, otherwise `onDelete: 'set null'` would
  silently unassign listened albums.

## Phase 3 – `/music` page (done)

- `src/api/albums.ts`, `src/hooks/useAlbums.ts`.
- Tabs "Listening" / "To-Listen" in `Toolbar`; "Add music" dialog calls
  `POST /albums`.
- Listening: mini thumbnail, name, artist, type `Badge`, date, "7 songs · 17
  minutes", status, simple track list (title, duration, rating, play).
- To-Listen: mini thumbnail, name, artist, date.
- Switching to "listened" without an artist asks for one (reuse
  `artist-select-groups.tsx`).
- `src/lib/format-date.ts`, `src/lib/format-duration.ts` with tests.

## Phase 4 – Album page and "Edit album" (done)

- Route `artists/:artistSlug/music/:year/:albumId`.
- `PageHeader` with album name and "Edit album" (`Pencil`); cover, info, track
  table with rating per track.
- "Edit album" dialog (`sm:max-w-2xl`): status, type, release date, delete
  tracks (with confirmation), delete album.

## Phase 5 – Artist music page (done)

- Tabs "Releases" / "Songs" in `Toolbar`.
- Releases: years as `CollapsibleBox`, album opens the album page.
- Songs: all rated tracks of listened albums, sorted by rating, `Select` filter
  "10" (default) / "9+" / "8+" / "all".
- Artist list: "tripleS K-Pop · 43 videos · 2 releases" (left out with 0
  releases).
- The artist page keeps its tab in the URL (`?tab=music`), so the links back
  from album and member pages open the right tab.

## Phase 6 – Import from discography (done)

- "Import releases" button on the artist music page opens a dialog
  (`sm:max-w-4xl`) with albums and singles/EPs; already imported ones are
  marked and disabled; multi-select.
- Channel ID from the artist's saved YouTube channels (handles resolved via the
  Data API). Without a channel the dialog shows a hint.
- Imported releases start as "To-Listen", already assigned to the artist.
  Releases are imported one after another; failed ones stay selected with
  their error message, so they can be tried again.
