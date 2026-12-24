# 0018: A watched video needs only an artist and a description

- **Status:** Accepted; the description is optional since [0024](./0024-video-description-is-optional.md), the artist for channels of Entertainment since [0035](./0035-entertainment-channels.md)
- **Date:** 2026-12-20

## Context

A watched video needed an artist, at least one member, a rating and a
description ([0017](./0017-extension-edits-video-details.md)). In practice
the user does not want to rate every video or pick its members: the
description already starts as "Channel - Title", and the artist says where
the video belongs.

## Decision

- Marking a video as watched needs only an artist and a description, in
  the backend (`PATCH /videos/{id}`) and in the shared rules
  (`getDetailErrors`) of the app's details dialog and the extension's
  overlay.
- Members and rating stay in both forms as optional choices. A second
  click on the chosen rating takes it away again.

## Consequences

- A video can be finished with one click on "Save as watched" when its
  artist is known.
- Watched videos can have no rating: lists show no `RatingBadge` for them
  and sort them last; the video page shows "—".
- Watched videos can have no members: they do not count for any member,
  and the app's highlight dialog asks to add members to the video first.
  Scenes sent from the extension still add their members to the video.
