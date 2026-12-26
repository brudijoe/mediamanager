# 0046: Videos find the artist's channel by its YouTube id

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

A video knows the YouTube id of its channel ("UC…"), but an artist's channel was
saved only with its link, often a handle ("@triplescosmos"). So the app
compared the names of both to link the channel on a video's page and to
suggest the artist of a new video. When a channel is renamed, its new videos no
longer match, and two channels can have the same name.

## Decision

- **An artist's channel stores its `youtubeChannelId`,** like a channel of
  Entertainment ([0035](./0035-entertainment-channels.md)). It comes from the
  YouTube Data API when the channel is saved, or from the link if it has the id.
- **The backend fills in older channels at startup,** with one request for each
  handle. A channel without an answer is tried again at the next start.
- **The backend matches** ([0044](./0044-derived-values-from-the-backend.md)):
  a video carries `artistChannelId`. When several artists share a channel,
  the one of the video's own artist counts; without one nothing is suggested.
- Names are no longer compared.

## Consequences

- A renamed channel still belongs to its artist.
- Without a YouTube Data API key, channels saved with a handle have no id, so their
  videos show the channel as plain text and suggest no artist.
