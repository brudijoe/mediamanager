# 0013: Subtitles only for Korean videos

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Every open video was checked for English subtitles (see
[0006](./0006-daily-subtitle-check-for-open-videos.md)). Some saved videos
are not Korean, e.g. "Austin Archives, A Town Called Panic (Full Movie)".
They are watched without subtitles, but still showed a red "No English
subtitles found" and cost a request to YouTube every morning.

The title tells the language well enough: Korean videos have Hangul in it,
even when it mixes in English hashtags ("MBCkpop [#직캠보고서🔍] #tripleS_Aura
…"). A Korean title with a hint like "[Eng]" is already covered by the title
check from [0010](./0010-subtitle-check-reads-the-watch-page.md).

The title is not always the original one: the Data API sends the original
(`snippet.title`), but the watch page (used without an API key or when the
API fails) is read with `hl=en` and can send an English translation of a
Korean title.

## Decision

- A video needs subtitles when its title contains Hangul
  (`\p{scx=Hangul}`, `needsSubtitles` in `src/lib/title-subtitles.ts`), or
  when its title is still unknown.
- The daily check skips videos that need no subtitles, and no ntfy
  notification is sent for them.
- The API sends the result as `subtitlesNeeded`; it is derived from the
  title, not stored, so it follows a changed title on its own.
- The card shows a neutral "No subtitles needed" status for them instead of
  red or amber. Because the title might be a translation, the user can still
  start the check by hand ("Check subtitles anyway"); found subtitles show
  as available, like on any other video.

## Consequences

- No more red status and no daily requests for videos that are not Korean.
- Only Korean counts: a Japanese or Chinese title is treated like an English
  one. That needs a new record if it changes.
- A Korean video whose saved title is an English translation is not checked
  every day. The manual check works, but subtitles that appear later are not
  reported for it.
