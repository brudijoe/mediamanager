# 0033: The first watched and listened date is saved

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

A look back on a year is planned ("what did I watch in 2027?"). The app only
knew when an entry was added and last changed, and every edit changes the
latter. When something was watched cannot be found out later, so the date has
to be saved before that feature exists.

## Decision

- `videos.watched_at` and `albums.listened_at` are set by the backend when the
  status changes to "watched" or "listened".
- **Only the first time counts.** The date stays when the status is changed
  back or the video is watched again, so a finished year never changes.
- **No made-up dates:** videos and albums finished before this record keep an
  empty date, also when they are edited.
- Nothing in the app shows the dates yet.

## Consequences

- For 2026 a look back can only use the publish date or the day an entry was
  added.
- A video marked as watched by mistake keeps the date of the mistake.
- A video finished before this record and watched again gets the date of the
  second time, because the first one is unknown.
