# 0006: Subtitle check once a day, only for open videos

- **Status:** Accepted; stops when YouTube throttles since [0054](./0054-daily-subtitle-check-stops-and-reports.md)
- **Date:** 2026-12-13

## Context

The subtitle checker tells the user (via ntfy) when English subtitles appear
on a video later, which often happens days after the upload. It used to
check every saved video at every backend start and every six hours, one
request right after the other.

With 222 videos this got the Pi throttled by YouTube (HTTP 429). 122 links
were then marked as "check not possible", although the videos were fine.
Most of those requests were pointless: a watched video, or one where English
subtitles were already found, cannot bring news.

## Decision

- Only videos that are not watched and have no English subtitles yet are
  checked (`needsSubtitleCheck` in `src/lib/subtitleChecker.ts`).
- The check runs once a day at 6:00 local time, before the user gets up. It
  does not run at startup, so deploys and restores do not ask YouTube again;
  the results are already in the database.
- The Pi sets `TZ=Europe/Berlin` (homelab Ansible template); without it the
  container would use UTC.
- HTTP 429 does not mark a video as failed: throttling says nothing about the
  video. Other errors (e.g. 404) still do.

## Consequences

- A few requests a day instead of hundreds; YouTube no longer throttles the Pi.
- Subtitles that appear during the day are reported the next morning.
- If the Pi is off at 6:00, that day's check is skipped.
- Saving a video and "retry" on a link card still check right away.
