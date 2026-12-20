# 0020: The extension's overlay stays out of the way of the video

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

[0017](./0017-extension-edits-video-details.md) made the overlay low: one
row of video details, one panel at a time, at most 768px wide at the
left. In use it still covered too much of the video. Its solid background
hid YouTube's subtitles, and it was wider than its content, because the
grip in the middle of the header made both halves as wide as the wider one.
The buttons in YouTube's controls split play, volume and time apart, and
the header's status line ("Watching · tripleS") changed only after saving,
so a status picked in "Video details" looked ignored.

## Decision

- The overlay is see-through (a light tint, text with a shadow, no blur)
  while the mouse is elsewhere, and solid under the mouse and while typing
  (`:focus-visible`, so a clicked Play button does not keep it solid). A
  button in the header keeps it solid, stored like its position.
- The header holds the logo, "MM" and, for a new video, an amber "Not saved
  yet" badge on the left; the panel buttons, the grip, "Solid
  background" and close on the right. No status or artist.
- The overlay is at most 624px wide, as wide as its row of video details;
  the badge is short ("Not saved yet") so the header fits too.
- The row of video details shows only the names (Members, Status, Rating,
  Keywords, Description): every detail is optional, so what is set is seen
  when it opens.
- Descriptions (video and scene) have two lines and grow up to about four.
- The buttons in YouTube's controls sit right of the time display and are
  named "Start scene", "End scene" and "MM".
- Only the highlight or scene that plays shows "Pause", with where the video
  stands next to it ("09:30 / 09:50").
- Chosen members and keywords fill a highlight's description as real text
  until the user types their own; the name stays the placeholder.

## Consequences

- Subtitles and the video stay visible while the overlay is open.
- Text on a see-through overlay depends on the video behind it; the shadow
  and the tint must stay when the overlay is restyled.
- Shortening labels is the next step if the overlay has to get narrower
  ("Video" and "Highlights" instead of "Video details" and "Highlight
  details").
