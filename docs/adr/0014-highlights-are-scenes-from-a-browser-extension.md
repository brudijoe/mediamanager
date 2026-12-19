# 0014: Highlights are scenes, marked on YouTube with a browser extension

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

A highlight was one point in time with a required description. To save a
funny moment at 09:25 in an hour-long video, the user had to switch to
Mediamanager while watching, or remember the time until the end. Both
interrupt watching, and moments get lost.

YouTube offers no way to keep such moments for us: Clips (with start and
end) can no longer be created since April 2026, and their replacement,
"Share at Timestamp", only shares a start time and still means switching
apps for every moment.

Videos are watched mainly on the desktop, in Chrome.

## Decision

- A highlight is a **scene** with a start and an end (`positionSeconds`,
  `endSeconds`). The end may be empty (highlights saved before this change,
  or a single moment); when set, the API checks that it lies after the
  start.
- The **description is optional**. Without one, the app names a highlight
  after its members and keywords ("Hayeon, ChaeWon · funny, bickering"), so
  the user does not have to invent a text for every scene.
- Scenes are marked **on YouTube itself** with our own Chrome extension
  (start and end on the timeline while the video keeps playing) and sent to
  Mediamanager in one go after the video. It may add a missing video with
  the status "Watching".
- `GET /videos/youtube/{youtubeId}` finds a saved video by its YouTube id,
  because the extension only knows the id of the watch page. Saved links
  come in several forms, so they are compared by their id, not by text.
- Desktop only: there is no mobile way to mark scenes.

## Consequences

- No switching between YouTube and Mediamanager while watching.
- Scenes have a known length, so they can later be cut into clips (e.g. with
  `yt-dlp --download-sections`).
- The extension depends on YouTube's page; a change there can break its
  timeline markers until it is updated.
- Old highlights keep a single time until they are edited.
- The lookup by YouTube id reads all saved videos. That is fine for a few
  thousand videos; a stored id column would be the next step if it ever is
  not.
