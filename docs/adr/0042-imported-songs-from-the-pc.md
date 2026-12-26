# 0042: Songs from the PC are marked as "Imported" until they are rated

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

About 300 K-pop songs lie as MP3 files on the PC, mostly the favorites of
their releases. They should move into the app with their releases, but a
release is always imported as a whole. Without a mark nobody could tell the
favorites from the songs that only came along.

## Decision

- A song has `fromPc`. It is set once at the import and **never cleared**. The
  app shows "Imported" in place of "–" while such a song is neither rated nor
  skipped; the backend answers this as `isImported` on every read. So taking a rating back shows "Imported" again, and it stays known
  which songs came from the PC.
- `POST /albums` accepts `fromPcVideoIds`. There is no UI for it: a script
  sends them. A song that is not on the album rejects the whole request, because
  it means the wrong album was chosen.
- Such an album is saved as **listened, without `listenedAt`**: it was heard
  long ago, nobody knows when, and it must not fill To-Listen.
- **Albums that are already saved are never changed** by the import. The request
  is answered with 409, as for every album added twice.
- `/music/imported` lists the open songs of all artists. The Music page links to
  it until all are rated. A song rated there stays in the list until the page
  is opened again, so a wrong tap can be corrected.

## Consequences

- Listened releases can hold songs that were never heard. They are unrated and
  do not count for any average.
- A favorite that belongs to an album saved before the import gets no mark.
