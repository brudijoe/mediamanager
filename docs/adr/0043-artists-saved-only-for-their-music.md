# 0043: Artists can be saved only for their music

- **Status:** Accepted; the artists page shows them by default since [0045](./0045-music-only-artists-shown-with-the-others.md)
- **Date:** 2026-12-26

## Context

The songs from the PC (ADR 0042) belong to about 70 artists that are not in
the app, most of them with one song. Creating an artist takes long because of its
members: pictures, aliases and the links to their other groups. But members
are only used for videos and highlights, never for music.

YouTube Music also has its own page for an artist. For some artists it is another
channel than the one with the videos (e.g. IVE), so the releases may not be
found through the official channel.

## Decision

- **An artist has `isMusicOnly`.** It is stored, because it is the user's
  decision: missing members alone can also mean that nobody has entered them
  yet. "Add artist" sets it, and the edit dialog can change it.
- The backend keeps it in step with the members: adding one makes it a full
  artist, and an artist with members cannot be marked.
- The artists page hides these artists. "Music only" in "Filters" shows only
  them, active and disbanded ones, and the search always finds them.
- Their pages leave out what would stay empty: the members, and videos and
  highlights as long as there are none.
- **A channel can have the type "music".** Its link is stored as
  `https://music.youtube.com/@name` or `/channel/UC…`. A YouTube link with a
  handle or channel ID is turned into it, because YouTube Music accepts both.
  They need not be the ID of the artist on YouTube Music: `@effi3e` belongs to
  Effie's video channel, but YouTube Music returns the same releases for it.
- "Import releases" asks a music channel first, then official ones, then the rest.
- **"Add artist" on the artists page adds such an artist** from its YouTube
  Music link (`POST /artists/from-youtube-music`). Name and picture come from
  YouTube; type, gender and status are chosen, because YouTube does not have
  them. Artist and music channel are saved together.
- Nothing is saved when YouTube does not know the link. Artists are never
  deleted (ADR 0003), so a mistyped link must not leave one behind. The same
  name or the same official or music channel leads to the saved artist.
- Artists with members still come from kprofiles, through the backend.
- The picture of an artist comes from its official channel, else from its music
  channel. The backend chooses it (`imageFile` of the artist), so the app has no
  rule of its own.

## Consequences

- A music channel is optional: artists with only an official channel work as
  before.
