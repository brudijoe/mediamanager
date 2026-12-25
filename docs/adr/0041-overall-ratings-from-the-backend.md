# 0041: Overall ratings come from the backend, but are not stored

- **Status:** Accepted
- **Date:** 2026-12-25

## Context

The app shows the average rating of an artist's videos and music and of an
Entertainment channel on several pages. Each page calculated it from all
videos and albums, so the rule for what counts was repeated in the app.
The rating of an album already came from the backend (ADR 0008).

## Decision

- **The backend calculates the overall ratings on every read:** `videoRating`
  and `musicRating` in `GET /artists`, `rating` in `GET /entertainment-channels`.
  - An artist's videos: the watched ones.
  - An artist's music: every rated song of the listened releases; each song
    counts the same.
  - A channel: its seen videos, watched or archived (ADR 0034).
- **They are not stored.** A saved average would have to be updated by every
  change of a video, song, status or artist, and would be wrong after one
  missed place. A few hundred rows are averaged fast enough.
- **The app still averages lists it puts together itself:** the "All …" boxes
  and years, which follow the search and filters, and the keywords.
- **One rule for rounding:** `averageRating` exists once in the backend (also
  for albums) and once in the app. The tests of both use the same examples.

## Consequences

- After a video or an album was changed, the app reloads the artists and
  channels, too, because they carry the ratings.
- With many thousands of videos or songs, the average can move into the SQL
  query without changing the API.
