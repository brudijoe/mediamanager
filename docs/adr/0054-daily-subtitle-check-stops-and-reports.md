# 0054: The daily subtitle check stops when throttled and reports its results

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

The daily check of the saved videos ([0006](./0006-daily-subtitle-check-for-open-videos.md))
went on with the next video after YouTube answered with HTTP 429, and open pages
did not hear about its results ([0016](./0016-live-updates-over-a-websocket.md)).
The check of the new videos ([0053](./0053-subscriptions-with-rules-per-channel.md))
already stops and reports.

## Decision

Both checks work the same way:

- HTTP 429 ends the check; the next one on the following day tries again.
- After the check, every open page is told once to reload, but only when a result was saved.

## Consequences

- No pointless requests while YouTube throttles.
- A page that stayed open overnight shows the new subtitle status in the morning.
- Videos after the throttled one wait a day longer.
