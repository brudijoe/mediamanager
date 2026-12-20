# 0017: The extension edits a video's details

- **Status:** Accepted; what a watched video needs is superseded by [0018](./0018-watched-video-needs-only-artist-and-description.md), the overlay's layout and look by [0020](./0020-extension-overlay-stays-out-of-the-way.md), moving only up or down by [0021](./0021-extension-overlay-moves-freely.md)
- **Date:** 2026-12-19

## Context

The Chrome extension ([0014](./0014-highlights-are-scenes-from-a-browser-extension.md))
started as a tool to mark scenes. While watching on YouTube, the user also
wants to finish the video itself: set it to Watched, rate it, pick its
members and keywords and describe it, also for a video that is not in
Mediamanager yet. Switching to the app for that breaks the flow.

The overlay is a shadow root inside YouTube's player: popups (Select,
Combobox, the date picker's calendar) would open outside it and outside
fullscreen.

## Decision

- The overlay's "Video details" panel edits what the app's details dialog
  edits: members in the video (also of a crossover / collaboration), status,
  rating, keywords and description (which starts as "Channel - Title",
  in the app too). "Save details" (or "Save as watched") saves them; a video
  that is not in Mediamanager yet is added first.
- Both ask for the same fields: the rules (`getDetailErrors`,
  `getInitialDescription`) live in `src/lib/video-details.ts`, and both use
  the same member list (`VideoMemberGroup`), chips for members and keywords
  (`ChoiceChips`) and rating chips (`VideoRatingChoice`). A watched video
  needs an artist, a member, a rating and a description.
- Choices without popups: the status as three buttons, collaboration artists
  through the overlay's artist search with buttons.
- The publication date comes from YouTube and is not edited in the overlay.
  When it is missing, a warning links to the video's page in Mediamanager.
- The overlay stays low while the video plays: its header holds a button
  for "Video details" and one for "Highlight details" (saved highlights and
  the scenes to send), and only one of them is open at a time. Without
  scenes there is no send row. The panels stay compact: members and
  keywords are chips that wrap like words, "Crossover / collaboration"
  shares the row of "Select all members", and the video details are one row of buttons
  that show what is set (members and keywords as a count, status, rating),
  with the save button at its end. One detail at a time opens below the
  row, so the overlay stays narrow and low; the members start open, because
  the scenes need them. On saving, the first missing detail opens and the
  other missing ones turn red. The description is one line.
- The overlay sits right above YouTube's controls, at the left and at most
  768px wide: full width left most of every row empty and hid the video
  while watching. A grip in the middle of its header moves it up or down, never out of the player and never over the timeline.
  The place is stored as a share of the player's height (in
  `chrome.storage`, the same for every video), so it fits the normal
  player, theater mode and fullscreen. A panel that needs more room pushes
  the overlay up by itself.
- Saved highlights are edited in their row with the fields of a new scene
  (no dialog in the overlay).
- The extension is named "Mediamanager for YouTube", and the overlay and its
  button in the player "Mediamanager", since it is no longer only about
  scenes.

## Consequences

- A video can be finished completely while watching it.
- Saving the details sets the members exactly as checked; sending scenes
  still only adds members.
- The overlay's panel gets long for an artist with many members; it scrolls
  inside the overlay, and the panel can be closed.
- The description is one line in the overlay; longer texts are easier to
  write in the app.
- Changing the video's artist and adding a missing date stay in the app.
