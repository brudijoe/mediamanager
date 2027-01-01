# Architecture decisions

Each file records one decision: why it was made and what follows from it.
Read the matching record before changing something it covers, so a deliberate
choice is not undone by accident.

| ADR | Decision | Date |
| --- | --- | --- |
| [0001](./0001-home-network-only-no-auth.md) | Home network only, no authentication | 2026-12-13 |
| [0002](./0002-dark-mode-only.md) | Dark mode only | 2026-12-11 |
| [0003](./0003-artists-and-members-are-never-deleted.md) | Artists and members are never deleted | 2026-12-07 |
| [0004](./0004-keywords-cannot-be-deleted-for-now.md) | Keywords cannot be deleted for now (superseded by 0015) | 2026-12-09 |
| [0005](./0005-versioned-migrations-instead-of-push.md) | Versioned migrations instead of `drizzle-kit push` | 2026-12-13 |
| [0006](./0006-daily-subtitle-check-for-open-videos.md) | Subtitle check once a day, only for open videos | 2026-12-13 |
| [0007](./0007-deploy-does-not-wait-for-ci.md) | `npm run deploy` does not wait for CI | 2026-12-13 |
| [0008](./0008-music-albums-from-youtube-music.md) | Music albums from YouTube Music | 2026-12-06 |
| [0009](./0009-skipped-songs.md) | Skipped songs | 2026-12-14 |
| [0010](./0010-subtitle-check-reads-the-watch-page.md) | Subtitle check reads the watch page, not the Data API | 2026-12-15 |
| [0011](./0011-stored-member-and-channel-pictures.md) | Member and channel pictures are stored on the Pi (highlight pictures added by 0027) | 2026-12-15 |
| [0012](./0012-music-video-marker-for-songs.md) | Music video marker for songs, filled in once at startup | 2026-12-18 |
| [0013](./0013-subtitles-only-for-korean-videos.md) | Subtitles only for Korean videos | 2026-12-18 |
| [0014](./0014-highlights-are-scenes-from-a-browser-extension.md) | Highlights are scenes, marked on YouTube with a browser extension | 2026-12-19 |
| [0015](./0015-unused-keywords-can-be-deleted.md) | Unused keywords can be deleted | 2026-12-19 |
| [0016](./0016-live-updates-over-a-websocket.md) | Live updates over a WebSocket | 2026-12-19 |
| [0017](./0017-extension-edits-video-details.md) | The extension edits a video's details (required fields superseded by 0018, overlay layout by 0020, moving only up or down by 0021) | 2026-12-19 |
| [0018](./0018-watched-video-needs-only-artist-and-description.md) | A watched video needs only an artist and a description (description optional since 0024) | 2026-12-20 |
| [0019](./0019-videos-rated-1-to-10-or-skipped.md) | Videos are rated from 1 to 10 or skipped (offered from 6 since 0039) | 2026-12-20 |
| [0020](./0020-extension-overlay-stays-out-of-the-way.md) | The extension's overlay stays out of the way of the video | 2026-12-20 |
| [0021](./0021-extension-overlay-moves-freely.md) | The extension's overlay moves freely in the player | 2026-12-20 |
| [0022](./0022-extension-version-counted-from-commits.md) | The extension's version is counted from the commits | 2026-12-20 |
| [0023](./0023-description-starts-as-the-youtube-title.md) | A video's description starts as the YouTube title (superseded by 0024) | 2026-12-21 |
| [0024](./0024-video-description-is-optional.md) | A video's description is optional | 2026-12-21 |
| [0025](./0025-video-takes-over-its-only-highlight-title.md) | A video can take over the title of its only highlight | 2026-12-21 |
| [0026](./0026-highlights-rated-1-to-10-without-skip.md) | Highlights are rated from 1 to 10, without a skip (offered from 6 since 0039) | 2026-12-21 |
| [0027](./0027-highlight-pictures-from-the-video.md) | A highlight gets a picture from its own scene (no picture possible added by 0028) | 2026-12-21 |
| [0028](./0028-video-remembers-when-no-picture-is-possible.md) | A video remembers when no picture of a scene is possible | 2026-12-21 |
| [0029](./0029-system-page-for-the-developer.md) | A System page for the developer | 2026-12-22 |
| [0030](./0030-backups-reported-by-the-pc.md) | The PC reports each backup to the app | 2026-12-22 |
| [0031](./0031-typed-api-client-from-openapi.md) | The app calls the API through openapi-fetch, typed from openapi.yaml | 2026-12-22 |
| [0032](./0032-member-channels-linked-to-members.md) | Member channels are linked to the members who run them | 2026-12-23 |
| [0033](./0033-first-watched-and-listened-date.md) | The first watched and listened date is saved | 2026-12-24 |
| [0034](./0034-archived-videos.md) | Seen videos can be archived without an artist | 2026-12-24 |
| [0035](./0035-entertainment-channels.md) | Entertainment lists channels, rated by their videos | 2026-12-24 |
| [0036](./0036-keyword-groups.md) | Keywords belong to groups | 2026-12-24 |
| [0037](./0037-entertainment-years-by-publication.md) | Entertainment groups videos by the year they were published | 2026-12-24 |
| [0038](./0038-tags-page-with-three-kinds.md) | One Tags page with keywords, topics and moments | 2026-12-24 |
| [0039](./0039-rewatches-and-ratings-from-6.md) | Rewatches and ratings from 6 to 10 | 2026-12-25 |
| [0040](./0040-contract-end-estimated.md) | The end of a contract is estimated from the debut | 2026-12-25 |
| [0041](./0041-overall-ratings-from-the-backend.md) | Overall ratings come from the backend, but are not stored | 2026-12-25 |
| [0042](./0042-imported-songs-from-the-pc.md) | Songs from the PC are marked as "Imported" until they are rated | 2026-12-26 |
| [0043](./0043-artists-saved-only-for-their-music.md) | Artists can be saved only for their music | 2026-12-26 |
| [0044](./0044-derived-values-from-the-backend.md) | Values derived from saved data come from the backend | 2026-12-26 |
| [0045](./0045-music-only-artists-shown-with-the-others.md) | Artists saved only for their music are shown with the others | 2026-12-26 |
| [0046](./0046-videos-find-their-artist-channel-by-id.md) | Videos find the artist's channel by its YouTube id | 2026-12-26 |
| [0047](./0047-tag-usage-per-kind-from-the-backend.md) | What uses a tag as which kind comes from the backend | 2026-12-26 |
| [0048](./0048-artists-with-members-can-be-music-only.md) | Artists with members can be saved only for their music | 2026-12-26 |
| [0049](./0049-artist-counts-from-the-backend.md) | An artist's number of videos and releases comes from the backend | 2026-12-26 |
| [0050](./0050-jumping-picture-fixed-by-an-earlier-start.md) | A jumping picture after "Restart" is fixed by an earlier start, not in code | 2026-12-26 |
| [0051](./0051-related-videos-as-a-group.md) | Videos that belong together are linked as a group | 2026-12-27 |
| [0052](./0052-as-little-logic-as-possible-in-the-frontend.md) | As little logic as possible in the frontend | 2026-12-27 |
| [0053](./0053-subscriptions-with-rules-per-channel.md) | New videos come from subscriptions with rules per channel | 2026-12-28 |
| [0054](./0054-daily-subtitle-check-stops-and-reports.md) | The daily subtitle check stops when throttled and reports its results | 2027-01-01 |
| [0055](./0055-counts-of-members-and-keywords-from-the-backend.md) | Member counts, keywords and related artists come from the backend | 2027-01-01 |
| [0056](./0056-open-videos-and-music-by-artist.md) | Open videos and albums are shown by artist | 2027-01-01 |

## Adding a record

1. Copy the newest file and give it the next number.
2. Fill in **Context** (the situation and the forces), **Decision** (what we
   do) and **Consequences** (what gets easier, what gets harder).
3. Add a row to the table above.

A record is not edited later to change the decision. If a decision changes,
write a new record and set the old one's status to
`Superseded by [00XX](./00XX-….md)`.
