# 0048: Artists with members can be saved only for their music

- **Status:** Accepted
- **Date:** 2026-12-26
- **Changes:** [0043](./0043-artists-saved-only-for-their-music.md) ("an artist with members cannot be marked")

## Context

Many full artists were imported with their members before "Music only" existed,
but no video of them is going to be watched. They could not be marked without deleting
their members, which would lose pictures, aliases and the links to other groups.

## Decision

- **Every artist can be marked as "Music only"** in its edit dialog.
- **The members stay saved.** Only the artist's Members card and the row in its
  details are hidden. Without the mark everything is shown again.
- Members can still be chosen for a video or highlight, and their own pages still open
  from other groups. The Videos card appears once there is a video, as before.
- The first member still makes an artist a full one, because "Add artist" sets the mark
  by itself. Further members do not change it: then it is the user's choice.

## Consequences

- `isMusicOnly` says nothing about whether members are saved.
