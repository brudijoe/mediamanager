# Code checks

Results of the code check (`/code-check`, see
[SKILL.md](../.claude/skills/code-check/SKILL.md)). The newest entry says from which commit the next check
starts.

## Checks

### 2026-12-29 · 5cf9b1b · whole app

- Fixed: copied code (checks and answer of a highlight in `videos.ts`, subtitle status of the menu and the
  pill, error text of the extension), dead code ("Add member" in the member dialog, the grayed-out member of a
  highlight), an observer the extension added again with every video, outdated comments, Node 26.15.1 also in
  `.nvmrc`, small updates.
- Fixed after the check: the daily subtitle check stops when YouTube throttles and tells open pages (ADR 0054);
  an unexpected error is a 500, and only an outage of the database a 503; the backend counts a member's videos
  and the keywords, and finds the related artists (ADR 0055).
- Open, to decide: `offeredGroups` exists on both sides, and the app still counts an artist's highlights and the
  videos and topics of a channel of Entertainment (ADR 0052); eight required fields without "(required)".
- Open, small: the 502 of `POST /videos/{id}/refresh` can never happen; adding the same tag twice at once
  answers 500 instead of 409; `DELETE /videos/{id}` answers 204 for an unknown id; the YouTube link rules and
  the cleanup of a tag's name exist on both sides; "Loading artists…" is text instead of a skeleton; in the
  fallback without the YouTube API, a title with `};` or a date with a time is not read.
- Waiting: Drizzle 1.0.0-rc.6 (breaking changes), TypeScript 7 in the web app (type check already passes),
  Geist font 6.

## Decided against

Suggestions the user turned down, with the reason, so they do not come up again.

None yet.
