# 0044: Values derived from saved data come from the backend

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

The overall ratings already come from the backend ([0041](./0041-overall-ratings-from-the-backend.md)),
but the app still had its own rules for other values: when a video counts as
seen, when a contract probably ends, which groups an idol has left, and which
saved artist an album belongs to. Some rules existed twice and had drifted apart: the
"Mark as listened" dialog compared artist names differently than the album
cards.

## Decision

- **What a saved item means is decided by the backend,** on every read and
  without storing it, like the ratings:
  - Video: `isSeen` (watched or archived, [0034](./0034-archived-videos.md)) and
    `lastWatchedAt` (the last rewatch, else the first time).
  - Artist: `contractEnd`, the estimate of [0040](./0040-contract-end-estimated.md),
    whose rule stays the same.
  - Other group of a member: `isPast` (the idol left it, or it disbanded).
  - Album: `matchedArtistId`, its artist or, until one is saved, the artist
    with the same name as on YouTube Music.
- **Names are compared by one rule** (`lib/artist-name.ts`): without case,
  accents and symbols, like the artist's URL. "Add artist" uses it, too, so it
  cannot add a second artist with the same URL.
- **The app decides how to show it:** texts ("ex IZ*ONE", "likely renewed"),
  colors, sorting, and what depends on the user's search and filters.
- Only a decision of the user is stored, e.g. `isMusicOnly`
  ([0043](./0043-artists-saved-only-for-their-music.md)).

## Consequences

- Every client, also the extension, gets the same answer.
- Albums can find their artist by its name, so the app reloads them after an
  artist was added or renamed.
- The guests of a song ("feat. …") are still read from its title in the app.
