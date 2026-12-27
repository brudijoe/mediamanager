# 0051: Videos that belong together are linked as a group

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Many saved videos are episodes of a series: about half of the titles carry a number like
"EP.3", "2화" or "#2". The app could not show that two of them belong together.

YouTube playlists do not help. Often there is none, or one holds 69 videos of several
series, and most of its videos are not saved here: usually only a few episodes of a series are.

## Decision

- **Only saved videos are linked,** by hand, and never with something outside the app.
- **Related videos are one group** (`video_groups`, `videos.group_id`), not pairs. Whoever is
  added sees all the others and is seen by them; five episodes would need ten pairs.
- **The group has no name and no page.** Nobody has to maintain a name, and the videos show
  what it is about. A name could be added to the table later.
- `PUT /videos/{id}/related` sets the whole group at once. A group that is down to one video
  is deleted, also when the other ones were deleted.
- `GET /videos` carries `groupVideoIds`, the whole group with the video itself, oldest first
  ([0044](./0044-derived-values-from-the-backend.md)). The group's id stays internal.
- **Videos are suggested, but never linked automatically.** Every channel writes its series differently, so
  `GET /videos/{id}/related/suggestions` offers up to five videos of the same channel with the most words in common in the
  title, without the words most titles of the channel have. If there are none, it offers the closest in time,
  but only for a video without a group.
- **Lists of videos keep them together,** where the best rated of them would stand,
  in one frame. A number in each row would not say which ones belong together.

## Consequences

- Such a list is no longer strictly sorted by rating: within a group the oldest is first.
- A video belongs to one group at most. Adding one of another group joins both
  groups, so nothing is torn apart; the dialog shows how many related videos it has.
- The order is the date of publication, not the number of the episode.
- The extension does not show related videos.
