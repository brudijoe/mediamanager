# Plan: Overview and subscriptions

Builds [ADR 0053](../adr/0053-subscriptions-with-rules-per-channel.md). Delete this file once
everything is built; the ADR stays.

Each step ends with green tests, lint, type check and knip, and can be committed on its own.

## Rules the result must match

| Channel | Show | Hide | Everything else | Shown of the newest 30 (2026-12-28) |
| --- | --- | --- | --- | --- |
| tripleS official | SSSnack, SIGNAL | SecretBase, 운명의 미소녀 | 5–50 min | 17 |
| PandanimRS | – | – | 5–45 min | 14 |
| MangoNimYT | – | – | from 5 min | 27 |
| NMIXX | PICK NMIXX | – | hide | 3 |

The original channel of PandanimRS (`@helloiamwoninicetomeetyou`) is simply not subscribed to.

## Step 1: Backend, find the new videos

**Tables** (`src/db/schema.ts`, one migration, and the diagram in `README.md`):

- `subscriptions`: `youtube_channel_id` (primary key), `everything_else` (`length`, `show` or `hide`),
  `min_seconds` and `max_seconds` (null = no limit), `last_checked_at`, `last_check_failed`, `created_at`, `updated_at`
- `subscription_series`: `id`, `youtube_channel_id` (cascade), `name`, `action` (`show` or `hide`);
  a name only once per channel
- `new_videos`: `youtube_video_id` (primary key), `youtube_channel_id` (cascade), `title`,
  `published_at`, `duration_seconds` (null = not known yet), `dismissed_at`

A subscription has no foreign key to a channel, because the channel is in one of two tables. A helper
deletes subscriptions without a saved channel. It runs after a channel was deleted or its link changed.

**`src/lib/youtube-data-api.ts`:** load a channel's newest 50 videos (`playlistItems`) and the lengths
of up to 50 videos (`videos`), checked with Zod like the others.

**`src/lib/subscription-checker.ts`:**

- At 9:00, 12:00, 15:00, 18:00 and 21:00 local time, one channel after the other. A new timer for each check, like
  `subtitleChecker.ts`, so the hours stay right when daylight saving time starts or ends.
- At startup only the channels whose last check is older than the latest check time of today, and only
  between 9:00 and 21:59.
- Right after subscribing, at any time.
- Save videos of the last 30 days, ask for the length only where it is missing, delete older ones.
  A dismissed video stays dismissed.
- One failing channel does not stop the others; it sets `last_check_failed`.
- Call `broadcastChanged()` only when something changed.

**Tests:** the next check time (also over night and over a change of daylight saving time), what is due at startup, API answers (missing fields, no length), new and known videos, 30 days, a failing channel,
a deleted channel that another artist still has.

## Step 2: Backend, rules and API

**`src/lib/subscription-rules.ts`:** a function without database access that takes a video and
the channel's rules and returns "shown" or the reason: hidden series (with its name), not in a shown series,
too short, too long, length not known yet. Both limits are inclusive. Before comparing, titles and series are brought into one form
(Unicode NFKC, lower case, single spaces).

**`src/lib/series-suggestions.ts`:** parts between `|` that repeat in at least two titles, without a
date or number at the end ("SIGNAL 261222" → "SIGNAL").

| Route | Purpose |
| --- | --- |
| `GET /new-videos` | The Overview: shown videos, newest first |
| `PUT` / `DELETE /new-videos/{youtubeVideoId}/dismissed` | Dismiss, undo |
| `POST /new-videos/{youtubeVideoId}/refresh` | Look for English subtitles again, at most every five minutes |
| `GET /subscriptions` | All saved channels with a YouTube id; the subscribed ones with rules, number of hidden videos and state of the last check |
| `POST /subscriptions` | Subscribe with the default rules and look for videos at once |
| `PUT` / `DELETE /subscriptions/{youtubeChannelId}` | Save the rules, unsubscribe |
| `GET /subscriptions/{youtubeChannelId}/hidden-videos` | Hidden videos with their reason |
| `GET /subscriptions/{youtubeChannelId}/series-suggestions` | Suggested series |
| `GET /subscriptions/{youtubeChannelId}/matches?text=` | How many of the found videos a series would match |

- The matches are a `GET` on purpose: every successful `POST` makes all open pages reload (ADR 0016).
- `GET /new-videos` leaves out dismissed and saved videos, and those from more than seven days before subscribing.
- Adding to To-Watch uses the existing `POST /videos`. The video then disappears from the list
  by itself, also when it was added by link or by the extension.
- Update `openapi.yaml`, run `npm run openapi:types`, add the new test files to `test:unit` / `test:db`.

**Tests:** the four channels above with their real titles and lengths as fixtures; "Show" wins against
"Hide"; exactly 5 and 50 minutes; changed rules apply to videos already found.

## Step 3: Overview page

- `src/routes/overview/`, route `/` instead of the redirect to `/videos`; the logo leads there. No fifth
  link in the header, which has no room for one on a phone.
- First row: "New videos" with their number, right of it "Subscriptions" and "Filters" (channel, only with more than one).
- One card per artist (Entertainment last), its heading leads to the artist. In it one short row per video, as
  high as a row of an artist's videos: small thumbnail, title (no link: the Overview only sorts), length, age and
  channel (leads to its rules), the subtitles left of the length, and at the end "To-Watch", "Watching" and
  "Dismiss" as text buttons.
- **Rows do not move while sorting.** An added or dismissed one stays, faded, until the page is left:
  "In To-Watch", or "Dismissed" with `UndoIconButton` left of the clicked button, which stays, disabled. Otherwise the next row slides
  under the mouse, and a double click hits it.
- Empty state: nothing new.
- Check at 432px, 1920px and 320px.

## Step 4: Manage subscriptions

- `src/routes/subscriptions/`: `/subscriptions` lists the saved channels below their artist (nobody
  remembers the names of all fan channels), the subscribed ones first,
  in two counted sections (Artists, Entertainment), with a search and "Filters". One click
  subscribes with the default rules.
- The page of a channel (`/artists/triples/channels/triples-official`, `/entertainment/behaind`) shows a subscribed one's
  rules as facts, edited in a dialog (series with Show or Hide, suggested series, "Everything else" with its limits
  in minutes), and below them the hidden videos, as the same rows as on the Overview, with their reason.
- A failed check shows as a `WarningAlert`.
- The Overview gets a "Subscriptions" button left of "Filters", and an empty state without any subscription that leads here.
- A bell on the channel's card (artist, member, Entertainment) subscribes and unsubscribes.

From here on it can be used every day.

## Step 5: "Hide series…" from the Overview

- Beside "Undo" of a dismissed video, a button opens a dialog with the parts of the title as `ChoiceChips`
  (`GET /new-videos/{youtubeVideoId}/series-suggestions`, the most likely one is chosen) and a text field.
- It says what the rule does before saving: "Matches 4 of 30 videos".
- Saving (`PUT /new-videos/{youtubeVideoId}/hidden-series`) adds the series with "Hide" to the channel's rules, or changes it
  from "Show" to "Hide". The video is then hidden by the rule and no longer dismissed, so it comes back with the others.

## Finish

- `README.md` (chapter, diagram), `CLAUDE.md` (Overview, subscriptions, start page), delete this plan.
- Build the four channels' rules on the Pi and compare the result after a week.

## Not part of this

Notifications, importing YouTube's subscriptions, other content on the Overview (continue watching, "a year
ago today", new albums), and matching PandanimRS with the original channel by length.
