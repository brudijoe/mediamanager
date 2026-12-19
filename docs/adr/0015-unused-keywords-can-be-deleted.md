# 0015: Unused keywords can be deleted

- **Status:** Accepted
- **Date:** 2026-12-19
- **Supersedes:** [0004](./0004-keywords-cannot-be-deleted-for-now.md)

## Context

[0004](./0004-keywords-cannot-be-deleted-for-now.md) turned keyword deletion
off while existing videos were still being tagged, so no keyword could
disappear from a video by accident.

Since then, keywords are added on the fly while tagging (e.g. "bickering"
for a highlight). A keyword that was added by mistake or with a typo, and is
not on any video or highlight yet, could only be renamed, never removed.
Deleting such a keyword changes nothing else.

## Decision

- A keyword that no video and no highlight uses can be deleted
  (`DELETE /keywords/{id}`). The keywords page shows the trash icon only in
  its row, after edit.
- A used keyword cannot be deleted; the API answers 409. The usage check is
  part of the `DELETE` statement itself, so a video saved with the keyword in
  the meantime keeps it.
- Removing a used keyword from all videos and highlights stays off, as in
  0004.

## Consequences

- Typos and keywords added by mistake can be cleaned up right away.
- To delete a used keyword, the user first removes it from its videos and
  highlights (or renames it into another one).
- `ensureKeywords` fills an empty keyword table with the default keywords at
  startup, so deleting every keyword brings the defaults back.
