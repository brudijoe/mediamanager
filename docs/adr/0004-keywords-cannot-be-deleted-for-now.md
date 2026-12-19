# 0004: Keywords cannot be deleted for now

- **Status:** Superseded by [0015](./0015-unused-keywords-can-be-deleted.md)
- **Date:** 2026-12-09

## Context

Keywords (e.g. "funny") are still being added to many existing videos in
production. Until that is done, there is no reliable data on how often a
keyword is used, so deleting one could remove something that is still needed.

Videos and highlights store keyword names in their own `keywords` array, not
as a foreign key, so a delete has to update those arrays as well.

## Decision

Keywords can be added and renamed, but not deleted. The DELETE route and the
delete UI were removed.

## Consequences

- No keyword can disappear from videos by accident while the data is
  incomplete.
- Unused or misspelled keywords stay until deletion comes back; renaming is
  the way to fix a typo.
- The earlier implementation (`array_remove` on videos and highlights in one
  transaction, plus a confirm dialog with usage counts) is in the git history
  and can be restored when this record is replaced.
