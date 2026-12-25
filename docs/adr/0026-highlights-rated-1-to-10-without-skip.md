# 0026: Highlights are rated from 1 to 10, without a skip

- **Status:** Accepted; only 6 to 10 are offered since [0039](./0039-rewatches-and-ratings-from-6.md)
- **Date:** 2026-12-21

## Context

Highlights are found by searching their members, keywords and descriptions.
Some scenes are better than others, and a list of an artist's or a member's
highlights (planned next) should be able to show and filter the best ones.
Videos and songs already have an optional rating from 1 to 10 or a skip
([0019](./0019-videos-rated-1-to-10-or-skipped.md),
[0009](./0009-skipped-songs.md)).

## Decision

- A highlight has an optional `rating` from 1 to 10 (a nullable column on
  `video_highlights`). `HighlightInput` always sends it, `null` for none,
  like `description`.
- **No skip.** A video or a song is watched or heard whether the user likes
  it or not, so "seen, deliberately not rated" means something there. A
  highlight exists only because the user marked the scene, so there is
  nothing to skip: no rating simply means "not rated".
- The choice is `RatingChoice` with `withSkip={false}`: the numbers 1 to 10,
  a second click takes the rating away. It sits between members and
  keywords, in the app's highlight dialog and in the extension's scene and
  highlight fields, like the rating in the video dialog.
- A highlight card shows the rating as the first fact row ("Rating" with a
  `RatingBadge`), only when there is one, like the video's own card.

## Consequences

- The Chrome extension sends the new field, so it has to be rebuilt
  (`npm run build:extension`) together with the backend update; an old build
  is rejected with "Please provide valid highlight details."
- Scene drafts the extension kept from before have no rating and are sent
  without one.
- The member and keyword pages do not show the rating yet; they move to the
  planned highlight lists with a rating filter.
