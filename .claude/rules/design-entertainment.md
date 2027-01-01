---
paths:
  - "mediamanager-web-app/src/routes/entertainment/**"
---

# Design of the Entertainment pages

- **Entertainment pages** (`/entertainment`, ADR 0035): channels outside
  "Artists", laid out like the artists page (search, `SectionCard`s). A card
  shows the average rating of its seen videos (`rating`,
  from the backend, ADR 0041), the best channel first. A channel's page
  (`ChannelPageLayout`, shared with the artist's channels, with edit and delete;
  only its status can be edited, active or inactive) lists "All videos"
  and one `LinkBox` per year of publication, each with its average; a year is
  one list, like an artist's (ADR 0037). No change of a rating ("−2.0") and no
  months: both confused. A channel's topics (badges on its card, the "Filters"
  menu, each year's info line; the badges with their number of videos, "movies 5", never "5x", which means a rewatch) are those of its seen videos (`topicsOf`), never
  set on the channel (ADR 0036). A video's page is the artist's (`VideoDetails`);
  links to a video use `videoPagePath`. The details dialog recognizes a video of
  such a channel; for any other channel "Belongs to" (`VideoSectionField`)
  switches from Artists to Entertainment and adds the channel on saving. Keep it easy to remove: its own code
  stays in `routes/entertainment/`, `api/entertainment.ts`,
  `hooks/useEntertainment.ts` and `lib/entertainment-paths.ts`, and shared
  components get props instead of importing from there (the details dialog is
  the exception: it adds the channel).
