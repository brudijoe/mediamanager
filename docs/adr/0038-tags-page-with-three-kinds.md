# 0038: One Tags page with keywords, topics and moments

- **Status:** Accepted
- **Date:** 2026-12-24
- **Extends:** [0036](./0036-keyword-groups.md)

## Context

With the groups of [0036](./0036-keyword-groups.md), one Keywords page showed
three different things in one table, with a "Used for" column to tell them
apart. Adding one meant answering what it is used for each time. A topic such
as "movies" is no keyword in the sense the others are, and the dialogs already
called it a topic.

## Decision

- **Tags** is the name for all of them together. `/tags` shows one card per
  kind, each with its own page and table:

  | Kind | Group | Says |
  | --- | --- | --- |
  | Keywords | `artists` | what happens between the people, with an artist |
  | Topics | `topics` | what an Entertainment video is about |
  | Moments | `entertainment-highlights` | what happens in an Entertainment highlight |

- The same names are used everywhere: dialogs, video page and extension.
- **The page decides the kind**, so the form only asks for the name.
- **One word can be two kinds.** Adding "funny" as a moment while it is a
  keyword puts the saved one into both. Renaming applies to both, and the
  dialog says so. Deleting takes it only out of the kind whose page is open;
  the last kind deletes it.
- **Each page counts only its own use**, in the web app, from the loaded
  videos. The trash icon needs no use as this kind
  ([0015](./0015-unused-keywords-can-be-deleted.md)). An item that is offered
  none of the tag's kinds any more (its video moved to Entertainment) counts
  on every page of the tag, so it is never overlooked.
- **The database, the API and its types still say "keyword"** and keep the
  groups. Only the web app translates them (`lib/tag-groups.ts`), so this
  needed no migration.
- Old `/keywords` links lead to the new pages.

## Consequences

- A new kind is a group in the backend, an entry in `TAG_GROUPS` and an icon.
- In code, "keyword" can mean any tag (API, `video.keywords`) or the kind
  "Keywords"; the group `artists` is always the kind.
- To remove Entertainment, drop the two other entries of `TAG_GROUPS`;
  `/tags/keywords` alone is the former Keywords page.
