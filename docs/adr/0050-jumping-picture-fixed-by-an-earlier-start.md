# 0050: A jumping picture after "Restart" is fixed by an earlier start, not in code

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

After "Restart" of a highlight (18:27 in `FY_kl1ay1z4`) the picture jumped around until about
18:29. Compared with the VP9 version of the video, more than half of the pictures in the two
seconds after the jump were wrong, although the video reported the right time.

- It happens with H.264 (`avc1`) and Chrome's graphics acceleration (Chrome 159, AMD Radeon RX
  6700 XT, driver of December 2026). Without acceleration it is gone, but it is needed.
- It depends on the place: 18:25 and 18:26 are clean, 18:27 and 18:28 are not. Probably the
  distance to the keyframe before decides (not proven).
- Of 24 checked videos, 5 exist in HD only as H.264, all from 2020 to 2024. The others also
  have AV1 (`av01`) in HD, with which it was not seen.

Tried without success:

- waiting 300 or 800 ms before playing, jumping twice, jumping somewhere else first
- YouTube's own `seekTo` instead of `currentTime`. A click on the timeline only looked better
  because it landed on a clean place.
- hiding H.264 from YouTube: the pictures were right, but these videos have VP9 only in 360p

## Decision

- **The user moves the highlight's start a second or more earlier,** until it plays cleanly. The
  README describes it as a known problem, and the extension says so in one line where a saved
  highlight is edited. The line is there for every video: which format plays is only known in
  YouTube's page, out of the extension's reach.
- The extension keeps setting `currentTime` and does not touch YouTube's player or formats.

## Consequences

- HD stays, and nothing depends on YouTube's internals.
- Each affected highlight has to be found and moved by hand, and starts a little early.
- If it happens often, the extension could read the keyframes from the pieces YouTube gives to
  the browser and start at a safe place before the highlight. That also starts early. Check first
  whether a newer driver or Chrome has fixed the decoding.
