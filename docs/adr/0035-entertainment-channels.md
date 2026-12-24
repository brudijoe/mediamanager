# 0035: Entertainment lists channels, rated by their videos

- **Status:** Accepted; years by publication, without months and changes of the rating, since [0037](./0037-entertainment-years-by-publication.md)
- **Date:** 2026-12-24

## Context

Some videos belong to no artist: variety shows, or channels that have nothing
to do with music. "Watched" needed an artist, so they could only be deleted or
archived ([0034](./0034-archived-videos.md)). The user wants to see at a
glance how good a channel is, and whether it gets better or worse over a year.
Nobody knows yet whether Entertainment is worth keeping, so it has to be easy
to remove.

## Decision

- Entertainment holds **channels** (`entertainment_channels`). A video belongs
  to one through its YouTube channel id, so nothing is assigned by hand and
  saved videos appear at once. Playlists are left out.
- A video can be watched without an artist while its channel is in
  Entertainment. With an artist it shows in both places.
- The details dialog recognizes a channel of Entertainment. For any other
  channel "Belongs to" switches between Artists (the default) and
  Entertainment; the latter adds the whole channel when the video is saved,
  because a single video cannot belong to Entertainment without it.
- **The rating is never entered:** it is the average of the channel's rated
  videos, like an album's. The card shows this year's average and its change
  since the last rated year; a channel's page shows the years, a year its
  months. The day a video was **seen** counts
  ([0033](./0033-first-watched-and-listened-date.md)); videos seen before that
  date was saved are listed as "Earlier" and compared with nothing.
- "Archive this video?" offers a rating. Otherwise only good videos would be
  rated, and every channel would look better than it is.
- Adding a channel needs the YouTube Data API, because only YouTube knows the
  id behind a link like `/@BeHaind`.
- A channel is active or inactive (it uploads nothing new). Inactive ones are
  hidden from `/entertainment` until "Only inactive" is chosen, like disbanded
  artists. The status is all that can be edited: name and picture come from
  YouTube, and with another link it would be another channel.

## How to remove it

The shared parts (`seen-videos.ts`, `ChannelMediaCard`,
`VideoDetails`) know nothing about Entertainment and can stay.

1. First give watched videos without an artist the status `archived`, or they
   are shown nowhere and cannot be saved again.
2. Delete `routes/entertainment/`, `api/entertainment.ts`,
   `hooks/useEntertainment.ts`, `lib/entertainment-paths.ts` and
   `testing/msw/entertainment.ts` in the web app, and
   `entertainment-channels.ts` with its test in the backend.
3. Remove the paths from `openapi.yaml`, the table from `schema.ts` (with a
   new migration) and the field `entertainmentChannelId` of a video. The type
   check then names every place that is left: the routes, the header link,
   the artist rule (`isEntertainmentVideo`, `artistOptional`), the page of a
   video (`videoPagePath`), "Belongs to" in the details dialog
   (`VideoSectionField`) and `ChannelBadge`.

## Consequences

- A channel without rated videos has no rating.
- Removing a channel keeps its videos; adding it again brings them back.
- Early in a year the average rests on few videos and moves a lot.
