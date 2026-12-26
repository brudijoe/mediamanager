# 0045: Artists saved only for their music are shown with the others

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

The artists page hid artists saved only for their music
([0043](./0043-artists-saved-only-for-their-music.md)) until the filter "Music
only" was on. After the import they are more than half of all artists, so most
of them could only be found by those who knew about the filter.

## Decision

- **The artists page shows them with all others.** A small teal note right of
  the name tells them apart.
- "Music only" in "Filters" still shows only them.
- **"Only disbanded" treats them like every artist:** disbanded ones are hidden
  until that filter is on, also in the search.
- Cards leave out "0 videos" and "0 releases", because most artists have only
  one of both.

## Consequences

- The list is longer. Artists with videos still come first, so those without
  any follow in alphabetical order below.
