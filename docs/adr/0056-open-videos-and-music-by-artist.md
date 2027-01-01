# 0056: Open videos and albums are shown by artist

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

The Overview lists new videos by artist ([0053](./0053-subscriptions-with-rules-per-channel.md)), but
Videos and Music listed the open ones in the order they were added. An open video named only its channel, and
the name of a member's or fan channel often does not say whose video it is. The artist is saved with a
video only when it is watched, so the app did not know it either.

## Decision

- **Watching, To-Watch, Listening and To-Listen show one card per artist**, in the order of the Overview: artists by
  name, then Entertainment, then "Unknown artist".
- **To-Watch keeps its large thumbnails** with the channel and the title below. Short rows like in To-Listen
  were tried in a draft and turned down.
- **The backend says whose video it is** (`artists`,
  [0052](./0052-as-little-logic-as-possible-in-the-frontend.md)): the saved artist, else every artist whose
  saved channel uploaded it ([0046](./0046-videos-find-their-artist-channel-by-id.md)). An album also gets the
  name of its saved artist (`matchedArtistName`). Nothing is stored, and the artist still has to be
  confirmed when a video is watched.
- **A video without a neighbour takes the whole row** on the large monitor, so Watching has no gaps.

## Consequences

- A video of a channel that is not saved stands below "Unknown artist" until the channel is saved or the
  video gets an artist.
- A video of a channel that two artists share gets a card of its own ("ARTMS, tripleS"), like on the
  Overview.
- With one video per artist, each card in Watching and To-Watch is a heading higher than before.
