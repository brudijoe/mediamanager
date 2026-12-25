# 0019: Videos are rated from 1 to 10 or skipped

- **Status:** Accepted; only 6 to 10 are offered since [0039](./0039-rewatches-and-ratings-from-6.md)
- **Date:** 2026-12-20

## Context

The rating of a video is optional
([0018](./0018-watched-video-needs-only-artist-and-description.md)), but the
chips only offered 7 to 10 ("Good" to "Legendary"). Some videos are worse
than that, and some the user watches but does not want to rate at all.
Leaving those without a rating mixes them up with videos nobody has judged
yet. Songs solved the same problem with "Skip"
([0009](./0009-skipped-songs.md)). Entertainment will need the same rating
soon.

## Decision

- A video is rated from 1 to 10, or **skipped**: a separate column
  `skipped` (boolean, default `false`) next to `rating`, like songs. A
  database check makes sure a skipped video has no rating; the API rejects
  both together. No magic rating value.
- The choice is one row of chips, `RatingChoice` from
  `@/components/common/rating-choice`: "Skip", then the numbers 1 to 10
  without words (ten words would need several rows). Outlined while not
  chosen, with the number in its rating color; the chosen chip is filled.
  A second click on the chosen chip takes the choice away.
- Skip stays neutral: gray text, a gray fill once chosen, and "Skipped" as a
  gray outline badge where a rating would be shown (`RatingBadge` with
  `skipped`). A skip is no judgement, so it gets no rating color.
- The chip says "Skip" (an action next to the numbers), the display says
  "Skipped" (a state), like "1 song skipped" on Music.

## Consequences

- "Not rated yet" and "watched, deliberately not rated" can be told apart.
- Skipped videos sort like unrated ones (last) and never match a rating
  filter.
- Entertainment can use `RatingChoice` and `RatingBadge` as they are.
- The Chrome extension sends the new field, so it has to be rebuilt
  (`npm run build:extension`) together with the backend update.
