# 0008: Music albums from YouTube Music

- **Status:** Accepted; skipped songs added by [0009](./0009-skipped-songs.md)
- **Date:** 2026-12-06

## Context

Albums (including EPs and singles) should be organized by artist, like
videos. Their data (title, type, cover, tracks) has to come from somewhere
without typing it in by hand.

## Decision

- **Source:** the unofficial YouTube Music API
  (`music.youtube.com/youtubei/v1`, client `WEB_REMIX`). It needs no login,
  no key and has no quota, but it may break when YouTube changes the format.
  The parsers are therefore tested against saved fixtures of real responses.
- **Release date:** YouTube Music only returns the year. The exact date is
  read from the "Released on: YYYY-MM-DD" line of the first auto-generated
  track through the official YouTube Data API. If that fails, only the year
  is shown.
- **Status:** `to-listen` → `listening` → `listened`, like
  `to-watch` → `watching` → `watched` for videos.
- **Artist:** set right away when importing from an artist's discography.
  When an album is added from a playlist link, the artist is assigned on
  "listened", like videos.
- **Duplicates:** detected by the album's `browseId` (`MPREb_…`), because
  different playlist links can lead to the same album.
- **Album rating:** not stored. It is the average of all rated tracks
  (unrated ones are ignored), rounded to one decimal (7.44 → 7.4,
  7.45 → 7.5), or `null` when no track is rated.
- **Tracks:** can be deleted (e.g. remixes). `position` keeps the original
  number, so gaps stay (1, 2, 4 after deleting track 3).
- **Not included:** members per track, featured artists and collaborations;
  one album belongs to one artist.
- **Playback:** one button opens the track on YouTube Music. Only the
  `videoId` is stored, so a YouTube link can be added later.

## Consequences

- Albums can be imported without an API key and without using the YouTube
  Data API quota (except for the release date).
- A format change at YouTube can break the import; the fixture tests show
  where, but the parsers then have to be updated.
- Derived values (track count, total duration, album rating) are always
  calculated and can never be out of date.
- Collaborations and features cannot be shown until this record is replaced.
