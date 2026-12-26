# 0049: An artist's number of videos and releases comes from the backend

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

The artist cards show how many videos and releases an artist has. The app
counted them itself, so the rule for what is in an artist's collection (watched
videos, listened releases) existed twice: in the backend for the ratings
([0041](./0041-overall-ratings-from-the-backend.md)) and in the app for the counts.
The artists page also had to wait for all videos and albums, only to sort its cards.

## Decision

- **`GET /artists` carries `videoCount` and `releaseCount`,** counted on every read and
  not stored, like the ratings and the other derived values
  ([0044](./0044-derived-values-from-the-backend.md)).
- The rule stays the same: watched videos (not archived ones) and listened releases,
  with or without a rating.
- **The app still counts the lists it puts together itself:** years, search results, and
  the highlights and members' videos, which it filters from the loaded videos.

## Consequences

- The artists page only loads the artists, and its order is final at once.
- The artist's videos and music pages still filter the loaded videos and albums by the
  same rule, because they show the items and not only their number.
