# 0025: A video can take over the title of its only highlight

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Some videos have a single highlight, and that highlight is what the video is
about. Its description (or, without one, its members and keywords) is then
the name the video should have, and the user typed it twice. A video's
description is optional and never a copy of something shown anyway
([0024](./0024-video-description-is-optional.md)).

## Decision

- Below the description of a video (the app's details dialog and the
  extension's overlay), "Use highlight title" fills the field with the title
  of the video's only highlight (`onlyHighlightTitle`): its description, or
  its members and keywords. Saving stays the user's choice.
- The button is there only while the video has exactly one highlight with a
  title, and disabled while the field already holds it. With several
  highlights the user would have to choose one; that is left out until needed.
- The video does not show its highlight's title on its own: a second
  highlight would rename it without the user doing anything.
- A highlight's description gets "Restore saved description" like a video's,
  while a saved highlight is edited (app and extension).

## Consequences

- The text is copied once and belongs to the video afterwards: changing the
  highlight later does not change the video.
