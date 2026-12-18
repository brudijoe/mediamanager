# 0012: Music video marker for songs, filled in once at startup

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

YouTube Music marks every song of an album as either an official music video
(`MUSIC_VIDEO_TYPE_OMV`) or the audio track with the cover (`…_ATV`). In
K-pop usually only the title songs get a music video, so the marker shows
the "big" songs of an album. The album request that imports an album already
contains it, so new albums get it for free.

Albums saved before the marker existed do not know it, and a migration cannot
ask YouTube Music. Deleting and re-adding those albums would lose their id
(and URL), status, ratings, skipped and deleted songs.

## Decision

- **Stored per song** as `album_tracks.has_music_video`, read during the
  import. The song table shows a small video icon after the title.
- **`null` means "not loaded yet".** At startup the backend loads every album
  that still has such songs once from YouTube Music (one request per album,
  with a pause between them) and fills in the marker. Nothing else of the
  album changes. A failed album stays `null` and is tried again at the next
  start; songs YouTube Music no longer lists get `false`.
- **The API reports `null` as `false`**, so the frontend only knows "has a
  music video" or not.
- **Not stored:** the explicit badge, play counts and the album description,
  although the same response contains them.

## Consequences

- Existing albums, also on the Pi, get the marker after the next start
  without any manual step.
- The backfill is a pattern for later additions from the same response
  (e.g. song credits): add a nullable column and fill it at startup.
- Until the backfill ran, old albums briefly show no icons.
