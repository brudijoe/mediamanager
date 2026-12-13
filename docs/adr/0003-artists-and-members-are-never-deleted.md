# 0003: Artists and members are never deleted

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

Videos, albums, highlights and members all hang off an artist. Deleting an
artist or member would leave that data without an owner or delete it with
the artist. The artist and member data is not typed in by hand: it is
imported from kprofiles.com profiles.

## Decision

Artists and members can be created and edited, but not deleted. The DELETE
endpoints were removed from the backend, `openapi.yaml` and the frontend.
The create endpoints (`POST /artists`, `POST /artists/{artistId}/members`)
stay, because the kprofiles import uses them.

The same person in several artists (e.g. IZ*ONE and later IVE) is one idol:
each membership is a `members` row linked to the same `idols` row.

## Consequences

- Watched videos and albums never lose their artist by accident.
- A wrong artist or member has to be fixed by editing, or removed directly in
  the database.
- `members.artistId` and the member links of videos and highlights use
  `ON DELETE RESTRICT`, so the database also refuses to delete an artist that
  still has members, or a member that is linked to a video or highlight.
