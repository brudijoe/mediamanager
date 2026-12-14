# 0009: Skipped songs

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Songs are rated from 1 to 10, or not at all ("–"). Some songs I hear but do
not want to rate, e.g. because the beat is not my taste. Leaving them at "–"
mixes them up with songs I have not heard yet, so it is not clear how much of
an album is still open. Deleting them is not right either: deleting is meant
for tracks that do not belong to the album (e.g. remixes, see
[0008](./0008-music-albums-from-youtube-music.md)).

## Decision

- A track can be **skipped**: a separate column `skipped` (boolean, default
  `false`) next to `rating`. A database check makes sure a skipped track has no
  rating; the API rejects both together.
- No magic rating value (e.g. `0`) for skipped songs: it would be easy to
  forget when calculating the average.
- The **album rating** (0008) stays the average of the rated tracks. Skipped
  and unrated tracks are both ignored.
- Skipped songs never appear in the artist's song list.
- A **counter** "x/y rated" counts rated and skipped songs as done, so it shows
  how many songs are still left. Releases show "n songs skipped".

## Consequences

- "Not heard yet" and "heard, no rating" can be told apart.
- Setting a rating takes back the skip, and skipping removes the rating, so
  the two can never contradict each other.
