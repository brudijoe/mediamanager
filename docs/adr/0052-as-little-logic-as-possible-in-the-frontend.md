# 0052: As little logic as possible in the frontend

- **Status:** Accepted
- **Date:** 2026-12-27
- **Extends:** [0044](./0044-derived-values-from-the-backend.md)

## Context

Rules keep ending up in the app and are moved to the backend later: the overall
ratings ([0041](./0041-overall-ratings-from-the-backend.md)), derived values
([0044](./0044-derived-values-from-the-backend.md)), the use of tags
([0047](./0047-tag-usage-per-kind-from-the-backend.md)) and the counts of an artist
([0049](./0049-artist-counts-from-the-backend.md)). It happened again with related videos
([0051](./0051-related-videos-as-a-group.md)): the suggestions, the order of a group and the
joining of two groups were first written in the app. The backend alone would
have torn a group apart when another client saved it.

Each record covered only its own values, so new features started with the same mistake.

## Decision

- **The backend decides, the frontend shows.** This holds for every new feature, in the app and
  in the extension, and not only for values derived from saved data.
- The question for each rule: **would another client need the same answer?** If yes, it goes into the
  backend, and the API delivers the finished result.
- **Backend:** what saved data means, who belongs together, counts, averages, matching,
  suggestions, an order that has a meaning, and what else changes when something is saved.
- **Frontend:** texts, colors, layout, the state of dialogs and forms, and searching, filtering,
  sorting or grouping the loaded list for display, by values the backend delivers.
  The averages of lists the app filters itself stay there, too (0041).
- **A missing value extends the API.** It is not calculated in the app because that is quicker.
- Forms may check input early to show an error at once, but the backend checks it, too.

## Consequences

- A rule exists once, has one test, and the app and the extension cannot drift apart.
- More features need a change of the API, with `openapi.yaml` and the generated types.
- Older code that breaks this rule is not moved all at once, but when it is touched.
