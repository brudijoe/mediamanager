# 0028: A video remembers when no picture of a scene is possible

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

[0027](./0027-highlight-pictures-from-the-video.md) gives a highlight a frame of its
scene. A highlight without one shows a placeholder, "No picture of this scene
yet", and the extension offers "Use current frame". That covers two different
cases the app could not tell apart:

- **Not yet:** an older highlight, an ad at the start of the scene, or a video
  that had not loaded. Another try gives a picture.
- **Not possible:** a protected video (DRM) draws as a black picture, and a
  video the browser will not let the page read throws a `SecurityError`. No
  try will ever give a picture, so "yet" promises something that never comes,
  and "Use current frame" only fails again.

Both reasons belong to the video, not to one scene: every scene of a protected
video is protected.

## Decision

- **The video remembers it:** `videos.framesBlocked` (boolean, false by
  default). The extension sets it with `PUT /videos/{id}/frames-blocked`, which
  needs no body.
- **The extension decides:** `player.framesBlocked()` is true while the video
  has DRM (`mediaKeys`) or the last frame could not be read (`SecurityError`).
  An ad or a video that has not loaded yet does not count: those pass.
  - After sending scenes, the extension sets the flag when the player says so
    and the video does not have it yet.
  - The "Picture" field of a scene or highlight says "No picture possible:
    protected video." instead of "No picture yet.", and "Use current frame" is
    disabled.
- **A picture wins:** when a frame is saved for one of the video's highlights
  after all, `PUT …/image` sets `framesBlocked` back to false, so a wrong guess
  heals itself.
- **The app shows it:** a highlight without a picture of a video with
  `framesBlocked` shows a gray `ShieldOff` with "No picture possible: protected
  video" instead of the yellow `ImageOff` with "No picture of this scene yet".
  Yellow means something can still be added, gray that nothing will come.

## Consequences

- Older highlights of a protected video show the gray placeholder as soon as
  the extension has met the video once, without being edited.
- Videos saved before this change are not marked until scenes are sent for
  them again in the extension.
- The extension needs a rebuild together with the backend, like for 0027.
