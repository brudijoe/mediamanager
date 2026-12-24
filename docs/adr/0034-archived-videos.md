# 0034: Seen videos can be archived without an artist

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

Many videos are watched and then deleted, because they have no highlight and
are nothing special. Others belong to no artist, but "watched" needs one
([0018](./0018-watched-video-needs-only-artist-and-description.md)). Both are
missing in a look back on the year
([0033](./0033-first-watched-and-listened-date.md)), because deleting removes
the row.

## Decision

- Videos get a fourth status, `archived`: seen, but not part of an artist's
  collection. It needs no artist. An artist that is already set is kept.
- The app asks "Archive this video?" first, because the video disappears from
  the lists. The extension does not: there "Save video" is the second step.
- `watched_at` is also set when a video is archived for the first time.
  Archiving a video that is already watched does not change the date.
- Archived videos are not on the Videos page, not among an artist's videos and
  not in the artist's count, and their subtitles are not checked. Highlights
  stay visible, and a member's counts include the video, as for every status.
- Deleting stays for videos added by mistake or not watched to the end.

## Consequences

- A look back can count everything that was seen, with channel, title, duration
  and thumbnail.
- An archived video without an artist has no page until the look back exists.
  Adding its link again says that it is archived and offers "Move to
  To-Watch"; the extension can change its status on YouTube.
- The table grows by the videos that used to be deleted; a row is small.
