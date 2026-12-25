# 0039: Rewatches and ratings from 6 to 10

- **Status:** Accepted
- **Date:** 2026-12-25
- **Changes:** the scale of [0019](./0019-videos-rated-1-to-10-or-skipped.md)
  and [0026](./0026-highlights-rated-1-to-10-without-skip.md)

## Context

Ratings from 1 to 5 were never chosen, not even for archived videos: the user
picks what to watch, and a bad video is not finished but deleted. At the same
time the rating alone says too little. A documentary can be a 10 and is still
watched once, while an 8 can run again and again. And nothing recorded how
often a video was watched: only the first time is saved
([0033](./0033-first-watched-and-listened-date.md)), and later times cannot be
found out afterwards.

## Decision

- **Videos and highlights offer 6 to 10.** The numbers keep their meaning, so
  saved ratings and averages stay valid. Only the choice changed: the API
  still accepts 1 to 10, so a video with an old low rating can be saved.
  **Songs keep 1 to 10**, because an album also holds songs nobody picked.
- **A 6 is not tied to "archived".** A good video without an artist is
  archived, too ([0034](./0034-archived-videos.md)).
- **No "rewatch value" or "classic" to set.** A video watched often is a
  classic, so the number of rewatches says it without another choice. (A
  `classic` column existed for a day; two migrations add and drop it.)
- **Each rewatch is a row with its time** (`video_rewatches`), not a counter,
  so "last watched" and a look back on a year are possible. `watched_at` stays
  the first time; a video was seen once plus its rewatches.
- **"Rewatch"** is the word everywhere. The icon on the video's page asks
  "Rewatch this video?": "Rewatch video" opens it on YouTube from the start and
  adds a rewatch, "Add rewatch" only adds it. The dialog lists the earlier
  times, and each rewatch can be deleted. Only for watched and archived videos.
- **Deleting a rewatch asks nothing, but can be undone.** The row stays, struck
  through, with "Undo" until the dialog closes. A question in a second dialog
  covered the first one, and in the row its button sat where the trash icon was,
  so a double click confirmed it. "Undo" sits left of the trash icon, which
  keeps its place, disabled. It suits a rewatch, because only a time is lost and the API can save it again
  (`watchedAt` of `POST /videos/{id}/rewatches`); videos, albums and channels
  hold more and keep their question.
- **Not in the extension.** It is for the first time: details and highlights. A
  rewatch starts in the app, and a second button would count it twice.
- **A badge like a medal shows the number of rewatches**, right of the rating in
  lists: "1x" bronze, "2x" silver, from "3x" on gold. The first time is not
  counted, so a video watched once has no badge: that is the normal case.
- **Changing the status adds no rewatch**, also not from "Watching" back to
  "Watched": that is often only a correction.
- A rewatch does not touch the video's `updatedAt`, so unsaved changes in the
  extension's overlay stay.

## Consequences

- Rewatches before this record are unknown; the count starts now.
- An archived video without an artist or an Entertainment channel has no page,
  so it has to move out of the archive before a rewatch can be added.
- A list of the videos watched most often is possible later.
