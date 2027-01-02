---
paths:
  - "mediamanager-web-app/src/routes/{overview,subscriptions}/**"
---

# Design of the Overview and the subscriptions

- **Overview** (`/`, ADR 0053): the start page only sorts new videos and never opens one; watching starts
  on Videos. Its task is a quick overview, so it stays low: one section "New videos" with its count,
  "Subscriptions" and "Filters" in the first row, and in it one `RowListCard` per artist
  (`groupByArtist`), by name, Entertainment last, so nothing moves when new ones arrive. A `NewVideoRow` (also for the
  hidden videos of a channel) is as high as a row of an artist's videos and ends with the user's decisions, on phones in a line below:
  "To-Watch", "Watching" and, in gray without a frame, "Dismiss" (one click each, all with text: icons alone are ambiguous).
  "Dismiss" does not ask, because it can be undone. What only informs is in the info line, first the
  subtitles (`SubtitlePill` with `inLine`, a button only while there is something to look for; none for a video that needs no
  subtitles), then the length and the age. The age (`VideoAge`) shows how long a video has been waiting, as colored text in the
  colors of the ratings (no badge: in these colors it is always a rating), one step per day: green up to "1 day ago", red from "10 days ago" on. A hidden video waits for nothing, so its age stays gray. A decided row
  stays in its place until the page is left, faded and with "In To-Watch" or "Dismissed" instead of its info line,
  so the next one does not slide under the mouse. After "Dismiss", "Undo" and
  "Hide series…" take the place of "To-Watch" and "Watching", right beside the clicked button. "Hide series…" (`HideSeriesDialog`) hides all videos
  of the same series: only there, because only then the question comes up, and the rows need no fourth button. The backend suggests the
  parts of the title and counts the matches; then the row says "Series hidden", and the
  video is one of the channel's hidden videos instead of a dismissed one. A card's heading leads to the
  artist, the channel's badge in a row (like on a video's page) to the channel's page.
- **Subscriptions** (`/subscriptions`, ADR 0053): two sections below each other, each a
  `StatusSection` with its count like "To-Watch" (24px apart, `space-y-6`): "Artists", one card per
  artist with its channels as rows (nobody remembers the names of all fan channels), and
  "Entertainment", one `SectionCard` per channel. A section without a match is left out. The first section shares its
  row with the search and "Filters". A page that
  lists several kinds of things does the same: headings with counts, no card around cards. The
  artists' cards differ in height, so they stand in CSS columns, not in a grid, which would leave
  gaps. Subscribed ones come first, decided once when the page opens, so nothing moves under the
  mouse after a click on a bell (`SubscribeButton`). There is only one page
  per channel, below its artist (`/artists/nmixx/channels/nmixx`, `channelPath`) or in Entertainment; links from
  here and from the Overview lead there (`subscribedChannelPath`). Its card looks like an artist's details
  (`ChannelPageLayout`, an 80px picture, the name only in the breadcrumb). A subscribed channel ends with a `SubscriptionSection`:
  "Subscription" with "Edit rules" in the heading's row (it names the rules, because "Edit" in the
  page's first row edits the channel) and one card, because the rules and what they hide belong together: the rules as
  facts (from `lg:` in two lines, from `2xl:` in one, because no picture stands beside them), and below a line "Hidden videos", the rows of the Overview with the reason as the first badge of the
  info line. Never mix the rules into the channel's card or give the hidden videos a section of their own.
