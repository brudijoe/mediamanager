# 0021: The extension's overlay moves freely in the player

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

[0017](./0017-extension-edits-video-details.md) let the overlay move only up
or down, always at the left of the player. The user moves it often, and
sometimes the important part of the video is on the left, or the subtitles
in the middle should stay free. The overlay is now narrow enough
([0020](./0020-extension-overlay-stays-out-of-the-way.md)) to leave room
beside it.

## Decision

- The overlay moves in both directions: by dragging its header or the grip
  (lucide's `Move`), with the grip's four arrow keys, and a double-click
  puts it back at the bottom left.
- Its place is stored as two shares (`overlay-position.ts`): the height
  above its lowest place as before, and how far right it sits as a share of
  the free width beside it (0 left, 1 right). A share of the free width, so
  it never leaves the player on the right, also when the player gets
  narrower; shares, so it fits the normal player, theater mode and
  fullscreen.
- A height stored by the earlier version is kept, at the left.

## Consequences

- The overlay can sit wherever it hides the least of the video.
- The place is one per browser, not per video, like before.
