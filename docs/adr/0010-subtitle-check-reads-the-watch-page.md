# 0010: Subtitle check reads the watch page, not the Data API

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The app needs to know whether a video has **English** subtitles that a
person made (not YouTube's automatic ones). The YouTube Data API is already
used for title, channel, publication date and duration, so it is a possible
source too:

- `videos.list` (`contentDetails.caption`) only says `true` or `false`:
  whether there are captions at all, not in which language.
- `captions.list` returns language and kind of each track (an API key is
  enough for public videos). It costs 50 quota units per video instead of 1.
- Quota is not a problem today: the app uses fewer than 20 of the 10,000
  daily units. The daily check asks once per open video (not watched, no
  English subtitles yet), so even 50 open videos would cost 2,500 units.
  It would only get tight at about 200 open videos.
- `YOUTUBE_API_KEY` is optional. Without a key there would be no subtitle
  check at all.
- Subtitles burned into the video are not caption tracks; no API knows them,
  so the title has to be checked anyway.

The watch page already gives everything that is needed, so there is no
reason to depend on the API for this.

## Decision

- The subtitle status is read from the video's watch page
  (`ytInitialPlayerResponse` in `src/lib/youtube-video-info.ts`): a caption
  track whose `languageCode` starts with `en` and whose `vssId` does not
  start with `a.` (automatic) counts as English subtitles.
- The title is checked as well (`src/lib/title-subtitles.ts`), e.g.
  `[ENG SUB]`, to find burned-in subtitles.
- The Data API stays for metadata only.

## Consequences

- The check needs no API key and uses no quota.
- The page format is undocumented and can change; the check then reports
  "check not possible" until the parser is fixed.
- Too many page requests get the Pi throttled (HTTP 429). That is why the
  check only runs once a day and only for open videos (see
  [0006](./0006-daily-subtitle-check-for-open-videos.md)).
- If the page stops working or throttling returns, `captions.list` is a
  realistic alternative (e.g. as a fallback when a key is set); that change
  needs a new record.
