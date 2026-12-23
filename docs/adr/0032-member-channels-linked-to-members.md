# 0032: Member channels are linked to the members who run them

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

A YouTube channel of an artist has a type; "member" means one or more members
run it. Nothing said which ones, so neither the channel's page nor a member's
page could lead to the other. Some channels are run by one member, some by
several, and a member can have more than one.

## Decision

- A table `youtube_channel_members` links channels and members, like
  `video_members`. A channel has from one member up to the whole group.
- Only channels of the type "member" have members, and only members of the
  channel's artist. The backend checks both; changing the type to official or
  fan removes the links.
- **The members are optional.** It is not always known who runs a channel, and
  saving it must not wait for that. Its page then shows "—".
- `memberIds` left out of a request keeps the current members.
- A member without a channel shows no "0 channels" and no "Channels" card,
  because that is most members.

## Consequences

- An idol in two groups (Sakura in IZ*ONE and LE SSERAFIM) has a member row
  and a channel row in each, so the channel is linked once per group.
- Channels saved before this record have no members until they are chosen in
  "Edit channel".
