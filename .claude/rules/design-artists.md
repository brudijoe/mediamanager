---
paths:
  - "mediamanager-web-app/src/routes/{artists,entertainment,music,videos}/**"
  - "mediamanager-web-app/src/pages/**"
  - "mediamanager-web-app/src/components/music/**"
---

# Design of the artist, member and detail pages

- **Detail pages** (one artist, member, album, video, channel) start with
  `DetailBreadcrumb` from `@/components/layout/detail-breadcrumb`
  (e.g. `Artists › tripleS › Members › ChaeWon`). Every parent is a page of its
  own, also the year of a video or album (`Artists › tripleS › Videos › 2026 › …`,
  helpers in `artist-breadcrumb.ts`), so the breadcrumb leads to the
  neighbours of a page. A video's page shows its `h1`
  as the `title` of one `DetailMediaCard` from
  `@/components/common/detail-card`: the picture left, the title and facts
  right of it, like an album's header. The facts (status, type, counts,
  aliases, …) are `DetailRow`s in that card, not badges next to the title. Every list of rows is a `DetailList`: each label
  sits on the first line of its value, so a long value (a title, a path)
  hangs below and the labels stay evenly spaced. Every line is 20px high, text
  or badge, so all rows have the same distance (`fact-rows.layout.test.tsx`);
  a badge that may wrap uses `py-px` to stay that high. A video's rows are in
  the order Description, Rating, Channel, Video title, Published, Duration, Watched (the day, only when known; "Rewatched", "[3x] last on 24.12.2026", after a rewatch), Members,
  then its tags (Topics, Moments, Keywords); a video of Entertainment leaves out
  an empty Description and empty Members. Its description is only that row, not a big title above (`titleHidden`,
  `sr-only` h1). From `2xl:` (before, the "Highlights" column leaves no room) six rows go down beside the thumbnail, as many as
  fit its height (fewer when a long value wraps: `useRowsPerColumn` measures them),
  and the rest continues in a second column (`flowRows` of
  `DetailMediaCard`; each child is one row); a highlight's card
  shows its description as a row the same way ("—" without one). Deleting and the status are not part of the edit
  dialog. **What the user does with the thing a page is about sits right of the breadcrumb**
  (artist, member, channel, album; `action` of `Toolbar`), always in this order: `SubscribeButton` (`inHeader`), `EditButton`
  ("Edit"), the trash icon (`DeleteIconButton` with `inHeader`); outlined, 32px, on phones only the icons. The card
  below only informs, with nothing in its corners: on the large monitor icons there stood far from everything. An album's status stays
  at the bottom of its card. A link is used where it is written: a channel's URL opens YouTube, with the copy icon
  right of it. A video shows its actions like the Watching card instead: play on the
  thumbnail, status, copy link, "Rewatch video" (`RewatchButton`, only for a seen video),
  edit and delete in the bar at its bottom (`VideoDetailThumbnail`), so it needs no "YouTube" row. Its page is a
  `StatusBoard` like Videos: "Video" on the left (a `StatusSection` without
  a count) with a `DetailMediaCard`, the facts beside the
  thumbnail like an album's header; "Highlights" on the right, like
  To-Watch: the count (no limit shown), cards with the highlight's picture
  (`HighlightPicture`: its own frame, ADR 0027, else a placeholder like
  the section cards, the yellow `ImageOff` circle and "No picture of this
  scene yet", or for a protected video (ADR 0028) a gray `ShieldOff` and
  "No picture possible: protected video"; never the video's thumbnail,
  which shows another moment;
  time, edit and delete in the bar on it), an `EmptyState`,
  and "Add highlight" at the end. The picture behaves like the video's
  thumbnail: full width on phones, 320px with the text beside it below
  `lg:` (wider would be blurry and fill the screen), the whole 320px
  column with the text below from `lg:`. Both columns use `Card size="sm"`, so the thumbnail and the
  first highlight's picture start at the same height.
  Below the video, `RelatedVideos` lists the videos it belongs together with (ADR 0051,
  `groupVideoIds` from the backend), oldest first, without the
  opened one, which is right above. In a list sorted by rating
  (`VideoRowList`) they stand below each other in one frame (`FramedRows`,
  without a background; "2 related videos" at the right edge from `lg:`), never indented, so all ratings
  stay below each other; when the
  others are not in that list, the info line says "1 related video". Without any, only the outlined button
  "Add related videos" shows, no empty box. Never link videos automatically:
  the dialog only suggests. Who belongs to a group, its order, joining two groups and the
  suggestions are decided by the backend.
  An album's page and the album cards on Music all use `AlbumHeader`
  from `@/components/music/album-header`: the cover, and beside it the release type as a
  plain `Badge`, the title, and one `MetaLine` with the artist's picture and
  name (linked to the artist page), release date and song count. Listening
  and the album page (an `h1` there, with edit and delete right of the
  breadcrumb) show it large (160px cover, the title `text-2xl sm:text-3xl`, text at
  the bottom of the cover, plus
  length and the rating once there is one), then the songs, then
  `CardActions`; To-Listen shows it `compact` (112px cover with the text at
  its bottom, the cover as wide as its
  status select below; `text-2xl` title, only the artist below it, because more facts wrapped in the 320px column; no
  songs), then `CardActions`. The songs are a `Table` (`TrackList`) with the
  headers `#`, Title, Artist (linked like in the header; below the title on
  phones), a `Clock` for the duration and a `Star` for the rating (like
  IMDb's 1–10 rating); number, duration and rating are centered. A song with an official
  music video gets a small `Video` icon after its title. The Artist column
  is the album's artist plus the guests from "feat."/"ft."/"featuring" in
  the title (`trackPerformers`); unit members are not shown, because
  neither the title nor YouTube Music's credits name them.
  A line between the songs and a hover background, like in every list.
  A song from the PC says "Imported" instead of "–" in its rating
  (`TrackRatingSelect`) until it is rated or skipped (`isImported`, ADR 0042).
  `/music/imported` lists these songs of all artists; a `LinkBox` below
  "Listening" leads there while any are left.
- **Artist and member pages** show the name and picture on an
  `SectionCard` from `@/components/common/section-card` (round 64px picture, name, "N details"; `sr-only` h1)
  that opens their details page (`artistPath(name, "details")`,
  `memberDetailsPath`). The details are cards as
  wide as the page, one below the other like on System › Storage (`sr-only`
  h1), but compact inside, not table rows, which cost too much height. First a
  `FactsCard` from `@/components/common/detail-card`: the picture (80px) left
  of the facts, "Edit" right of the breadcrumb; from `lg:` three rows go down beside
  it and the rest into the next columns, like on a video's page and at the same
  distance (`FlowingDetailList`). An artist's "Rating" shows
  the same badges as the card on `/artists` (`ArtistRatings`): the average of
  the watched videos, and that of all songs of the listened releases (each song
  counts the same). The backend calculates these overall ratings, and a channel's,
  on every read (ADR 0041); the app averages only lists it filters itself
  (`averageRating` in `lib/average-rating.ts`: years, boxes). An artist's
  members are only counted there, and "Contract end" is an estimate (ADR 0040).
  What a saved item means (`isSeen`, `lastWatchedAt`, `contractEnd`, `isPast`, `matchedArtistId`, `artistChannelId`, `isImported`, a tag's `usage` per kind, an artist's `relatedArtists`) is
  always decided by the backend, never by a rule in the app (ADR 0044). Then `VideoInsights` from
  `videos/video-insights.tsx`: "Keywords", badges with their number of videos
  (`keywords` from the backend, ADR 0055: once per video, whether on the video or its highlights; for a
  member only their own highlights; a click searches the videos), for an artist
  with the average rating of these videos as the colored end of the badge (only from 3
  rated videos; also a column of the Tags page's tables), and the
  videos watched again ("Rewatched 3x"). No years: too few videos per year,
  and a rewatch belongs to another year than the video.
  The member page shows its card in the artist page's grid, next
  to a "Videos" and a "Highlights" card that open the member's videos and
  highlights (`memberVideosPath`, `memberHighlightsPath`), built like the
  artist's (`VideosOverview`, `VideosOfYear` from `videos/video-list-pages.tsx`,
  `HighlightsOverview`, `HighlightsOfYear` from
  `highlights/highlight-list-pages.tsx`). A member's videos are all they are
  tagged in, on the video or a highlight, whatever its status
  (`memberVideosOf`), so the page lists as many as the member list counts (`videoCount` from the backend). A
  "Channels" card (`memberChannelsPath`, ADR 0032) appears only when the member runs
  a channel; the member list counts channels only then, too.
- **Artist pages:** the artist page (`/artists/triples`) shows only
  `SectionCard`s (`sr-only` h1), laid out like the cards on the
  artists page (round 64px picture or icon, name, info line; same grid):
  first the artist's card (official channel picture, name, "4 details"),
  which opens the details
  (`artistPath(name, "details")`: debut, type, gender, status and edit,
  `sr-only` h1), then one card per section with its counts: Videos, Highlights (of all
  the artist's videos, whatever their status: scenes are mostly marked while
  watching), Music, Channels, Members, and Related only when an artist shares members. An artist saved only
  for its music (`isMusicOnly`, ADR 0043) has no Members card, also with saved members (ADR 0048), and Videos and
  Highlights only once there are any. Each
  section is its own page (`artistPath(name, "music")`) with
  `ArtistSectionHeader` (breadcrumb, `sr-only` h1). A page without a
  search passes its filters and action to the header (`filters`, `action`),
  so they sit right of the breadcrumb instead of in a row of their own
  (music, a music year, channels, members); a page with a search (videos,
  highlights) keeps its `Toolbar` below the breadcrumb. Videos, Highlights
  and Music list "All …" as a `CollapsibleBox`, then one `LinkBox` per year
  to its own page (`artistYearPath`, `/videos/2026`; videos without a date
  use `unknown`). Videos (also a member's) and Music show the average rating of
  each box first (the cards on the artist page show only counts); highlights do not: most
  are not rated. Filters and the search (`?q=`, `useSearchParam`) live in the URL and the year links
  keep them. A keyword badge opens that search (`artistSearchPath`): a video's
  keywords the videos, a highlight's the highlights; old
  `/artists/…/keywords/…` links go to the videos' search. Topics,
  moments, tags of a video without an artist and the badges in the tables of
  the Tags page open the tag's own page instead (`tagPath`, `/tags/topics/movies`):
  every video and highlight that uses it, whoever the artist is, to find where
  a tag has to be removed before it can be deleted. Row lists across
  artists leave out `artistName`, so each row names its artist.
  Music's "Import releases" is the header's action left of "Filters";
  below `sm:` it says only "Import", so it fits next to the breadcrumb.
  Old `?tab=` links are sent to the section's page.
