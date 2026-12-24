# 0037: Entertainment groups videos by the year they were published

- **Status:** Accepted
- **Date:** 2026-12-24
- **Changes:** [0035](./0035-entertainment-channels.md)

## Context

[0035](./0035-entertainment-channels.md) put a video into the year it was
**seen**. A video from 2017 watched today stood under 2026. That was confusing
next to the artist pages, which group by publication, and it did not answer
the actual question: does the channel get better or worse over the years?

## Decision

- The years of a channel are those in which its seen videos were
  **published**, like on the artist pages. A video without a date is under
  "Unknown year".
- A year is one list, like an artist's; no months.
- **The rating is one number**: the average of all seen videos on the card and
  the channel's page, and the average of a year next to that year. The change
  since the year before ("−2.0") and the year in brackets are gone: without an
  explanation nobody understood them. How to show the development is open.
- The day a video was seen is still saved
  ([0033](./0033-first-watched-and-listened-date.md)), for a look back on what
  the user watched in a year.
- The URL shows the channel's name (`/entertainment/behaind`), like an
  artist's. The id still works and leads there; it stays in the URL only when
  two channels share a name.

## Consequences

- Whether a channel gets better or worse is only visible by comparing the
  ratings of its years.
