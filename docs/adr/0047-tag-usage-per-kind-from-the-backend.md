# 0047: What uses a tag as which kind comes from the backend

- **Status:** Accepted
- **Date:** 2026-12-26
- **Changes:** [0038](./0038-tags-page-with-three-kinds.md) ("in the web app, from the loaded videos")

## Context

One word can be two kinds of tag, e.g. "funny" as a keyword and as a moment.
The backend counted only the word. The web app had its own rule for what counts as
which kind, and that rule decides whether the trash icon is shown.

## Decision

- **`GET /keywords` lists the uses of each kind** (`usage`: the ids of the videos and
  highlights for each group), like the other values that say what a saved item
  means ([0044](./0044-derived-values-from-the-backend.md)). Nothing is stored.
- **Ids instead of numbers,** because a tag's page also shows these videos and highlights.
  The app only finds them among those it has loaded.
- The rule of 0038 stays: an item that is offered none of the tag's kinds any more
  counts for all of them.
- `videoCount` and `highlightCount` still count the word, for the order in the dialogs.
- The average rating in the table stays in the app, like that of every list it
  filters ([0041](./0041-overall-ratings-from-the-backend.md)).

## Consequences

- The forms of the app and the extension keep `offeredGroups` (`lib/tag-groups.ts`): they
  show the right fields before anything is saved. A new kind of tag has to be added in both.
- Adding or deleting a channel of Entertainment changes the uses, so the app
  reloads the tags, too.
