# 0023: A video's description starts as the YouTube title

- **Status:** Superseded by [0024](./0024-video-description-is-optional.md)
- **Date:** 2026-12-21

## Context

The details form (the app's dialog and the extension's overlay) started an
empty description as "Channel - Title"
([0017](./0017-extension-edits-video-details.md),
[0018](./0018-watched-video-needs-only-artist-and-description.md)), and most
watched videos were saved with that text unchanged. The channel is already
shown on its own: the video page has a "Channel" row, so the name repeated
it, and on the artist's pages it is mostly the artist's own channel. Lists
that show a video without a description already used only the title.

## Decision

- An empty description starts as the YouTube title alone
  (`getTitleDescription`), also as the field's placeholder.
- A migration (`description_title_only`) changes saved descriptions that are
  exactly "Channel - Title" to the title. Descriptions written or changed by
  hand stay as they are.
- The description stays required for a watched video (0018).

## Consequences

- Video names are shorter and the channel is not repeated.
- Saved videos look the same whether they were saved before or after this
  change.
