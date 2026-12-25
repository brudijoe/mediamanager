# 0036: Keywords belong to groups

- **Status:** Accepted (shown as three kinds of tags since [0038](./0038-tags-page-with-three-kinds.md))
- **Date:** 2026-12-24

## Context

The keywords were made for artists and describe what happens between people
("teasing", "bickering"). A video of Entertainment
([0035](./0035-entertainment-channels.md)) is first of all *about* something:
movies, games, science. Its highlights are rarely about relationships either.
One list for everything would offer "teasing" for a film essay and "movies"
for a dance practice.

Channels change: one that played games may talk only about movies today, so a
fixed type for a channel would soon be wrong.

## Decision

- There is still **one list of keywords**, and each keyword is in at least one
  group (`keywords.groups`):
  - `artists`: videos and highlights with an artist. All keywords from before.
  - `topics`: what an Entertainment video is about.
  - `entertainment-highlights`: highlights of Entertainment videos.
- A keyword can be in several groups ("funny"), so it is not needed twice.
- A video of Entertainment that also has an artist (idols in a show) gets both:
  topics and the artists' keywords.
- **A channel has no topics of its own.** They come from its seen videos, the
  most frequent first. Each year names its topics, so a change is visible, and
  the "Filters" menu on `/entertainment` offers them.
- **Groups only decide what is offered.** The backend does not check them when
  a video is saved, and a keyword that leaves a group stays on its videos,
  still shown there so it can be removed.
- YouTube's own categories are not used: they are often wrong (a full movie is
  filed under "Music").

## Consequences

- Adding a keyword takes one more choice, without a default: a wrong guess
  would put topics into the artists' list.
- To remove Entertainment, drop the column `groups` and `lib/tag-groups.ts`
  as well; the keywords themselves can stay.
