# 0055: Member counts, keywords and related artists come from the backend

- **Status:** Accepted
- **Date:** 2027-01-01
- **Extends:** [0052](./0052-as-little-logic-as-possible-in-the-frontend.md)
- **Changes:** [0041](./0041-overall-ratings-from-the-backend.md) and [0047](./0047-tag-usage-per-kind-from-the-backend.md)
  (the app averaged the keywords), [0049](./0049-artist-counts-from-the-backend.md) (the app counted the members' videos)

## Context

The first code check found rules of [0052](./0052-as-little-logic-as-possible-in-the-frontend.md) that were
still in the app: which artists are related, in how many videos and highlights a member
is, and how often an artist or member has each keyword, with its average rating. The member
pages and the details dialog loaded all videos only to count them.

## Decision

- **`GET /artists` carries them,** calculated on every read and not stored, like the other counts:
  - Artist: `relatedArtists` (shares a member, oldest debut first) and `keywords` of the watched
    videos with their number and average rating.
  - Member: `videoCount`, `highlightCount` and `keywords`, whatever the status and artist of the videos.
    Only the member's own highlights count. Their keywords have no rating: most videos show the whole group.
- **`GET /keywords` carries the average rating** of the seen videos for each kind of a tag (`usage`).
- The rules stay the same: a video counts once per keyword, the topics and moments of a show are no keywords
  of its artist, and an average needs 3 rated videos.
- **The app still counts and averages the lists it filters itself:** years and search results.

## Consequences

- The artist, member and Tags pages no longer wait for all videos to show their numbers.
- `GET /artists` reads the videos, highlights and keywords, too. Saving a highlight, renaming a
  tag or adding a channel of Entertainment therefore reloads the artists.
- The list of a member's videos is still filtered in the app by the same rule, because it shows the videos
  and not only their number.
- Not moved yet: the number of an artist's highlights, and the videos and topics of a channel of Entertainment.
