# 0024: A video's description is optional

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

A watched video needed a description
([0018](./0018-watched-video-needs-only-artist-and-description.md)), and the
details form filled it with the YouTube title
([0023](./0023-description-starts-as-the-youtube-title.md)). Lists and the
video page already showed the YouTube title when a video had no
description, so the rule only made the user type what would be shown
anyway: clearing the field ended in "Enter a description.". The database
could also not tell a description of the user's own from a copied title.

A description written by hand ("Jahresabschluss 2025, das war lustig") was
lost when it was cleared or overwritten by mistake. The app's dialog has
"Cancel"; the extension's overlay has no such way back.

## Decision

- The description is optional, also for a watched video, in the backend
  (`PATCH /videos/{id}`, blank is saved as `null`) and in the shared rules
  (`getDetailErrors`). A watched video needs only an artist.
- The field starts with the user's own description only; empty, its
  placeholder shows the YouTube title, which lists and the video page show
  instead.
- A migration (`description_title_to_null`) turns descriptions that are only
  the title into `null`. Descriptions written or changed by hand stay.
- "Restore saved description", a button below the field
  (`DescriptionTextarea`), brings the saved text back, in the app's dialog
  and in the extension. It is there whenever a description is saved and
  disabled until the text changes: an icon that appeared inside the field
  made the text wrap anew while typing.

## Consequences

- A video can be marked as watched with one click once its artist is known.
- `null` means "no description of our own"; the YouTube title is only shown,
  never stored as a copy.
- After saving, an overwritten description is gone; there is no history.
