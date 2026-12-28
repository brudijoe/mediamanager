# 0053: New videos come from subscriptions with rules per channel

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

New videos are found on YouTube and their links are pasted here. YouTube's own feed shows only
some of them, and a busy channel buries the rest: 12 of the 15 newest uploads of "tripleS official"
were Shorts, and they covered only three days.

Even without Shorts most uploads are not interesting: music videos, teasers and song clips, a
series the user does not follow, or live streams of two hours. What is interesting differs per
channel, so one filter for all of them does not work.

Checked with real uploads on 2026-12-28:

- YouTube keeps a playlist of each channel's videos without its Shorts. Its id is the channel's id with
  `UULF` instead of `UC`. The Data API returns its newest 50 videos in one request, and their
  lengths in a second one.
- A series is usually named in the title ("… | SSSnack", "… | PICK NMIXX").
- The length alone drops wanted videos (a "SIGNAL" of 4:53). The series alone keeps
  unwanted ones: music videos, teasers and long streams belong to no series.

## Decision

- **Only channels saved here can be subscribed to,** an artist's (also a member's or a fan channel) or one of
  Entertainment. A subscription belongs to the YouTube channel id, and nothing is subscribed at first.
- **An Overview is the start page** (`/`). It lists the new videos of all subscriptions grouped by artist, newest
  first within a group, or the videos of a group with four channels would be scattered.
  One click puts a video into To-Watch or Watching, or dismisses it. It only sorts and does not open videos: watching starts
  on the Videos page, or a video would be watched without a status, position or rating.
- **The series decides before the length.** For each channel:
  1. A series set to "Show" is shown, whatever its length.
  2. A series set to "Hide" is hidden. When a title names both, "Show" wins, so nothing wanted is missed.
  3. Everything else is filtered by length (5 to 50 minutes at first, each limit can be changed or removed), all shown, or
     all hidden.
- **A series is a text in the title,** without regard to upper and lower case. Series are suggested from
  the parts of the titles that repeat, but never hidden automatically. A series can also be hidden from the Overview,
  after dismissing one of its videos; before saving, the dialog says how many videos the text matches. That video is then no longer dismissed but hidden by the rule, or
  it would stay away after the rule is deleted, without a place to find it.
- **The Overview says whether a Korean video has English subtitles**, which often decides whether it is worth
  saving ([0013](./0013-subtitles-only-for-korean-videos.md)). That needs one request to the watch page per video
  ([0010](./0010-subtitle-check-reads-the-watch-page.md)), so only shown videos without a positive answer are
  asked about, once a day, and the check stops when YouTube throttles. A click on the subtitle symbol asks again
  at once, like for a saved video: at most every five minutes per video, and for hidden videos, too.
- **A new video is a short row**, like in the list of an artist's videos, with its buttons at the end. The first
  version used the large cards of To-Watch: five videos filled more than a screen, and the overview was gone.
- **A channel keeps its one page**, below its artist or in Entertainment, and the subscription is a section of it:
  the rules and the videos they hide in one card. A page
  of its own for the subscription showed the same channel a second time, with other facts and another pencil.
- **Hidden videos can be looked up** on the page of their channel with the reason, and put into To-Watch from
  there. Otherwise a rule that is too broad would go unnoticed.
- **Videos leave 30 days after their publication,** so no second To-Watch list builds up. A new
  subscription starts with the last seven days.
- **The backend applies the rules on every read**
  ([0044](./0044-derived-values-from-the-backend.md), [0052](./0052-as-little-logic-as-possible-in-the-frontend.md)).
  The result is not stored, so a changed rule also counts for videos already found.
- **The channels are checked at 9:00, 12:00, 15:00, 18:00 and 21:00** local time, one after the other.
  Nobody looks for new videos at night. A restart asks YouTube again only when a check of the day was
  missed, and never outside these hours
  (see [0006](./0006-daily-subtitle-check-for-open-videos.md)). A new subscription is checked at once, at any time.
- **No notifications.** A busy channel uploads twice a day.

## Consequences

- Subscriptions need the YouTube Data API key, like adding a channel to Entertainment. 20 channels
  need at most 200 requests a day; the API allows 10,000 units, and each request costs one.
- The `UULF` playlist is not documented by YouTube. If it disappears, the check fails and the
  subscription shows it. The channel's normal uploads (`UU…`) would be the replacement, but contain the Shorts.
- What is uploaded after 21:00 shows up at 9:00 the next morning. Nothing is lost: each check reads the
  newest 50 videos.
- A series without a fixed text in its title cannot be shown or hidden as a whole.
- "Show" also lets through a series' teasers of one minute.
- A video whose length is not known yet (e.g. a premiere) waits among the hidden ones.
- The titles are the original ones, often Korean. A translation could change and break a rule.
- YouTube's own subscriptions are not imported.
