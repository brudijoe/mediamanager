# 0054: The guests of a song come from the backend

- **Status:** Accepted
- **Date:** 2026-12-29
- **Extends:** [0044](./0044-derived-values-from-the-backend.md)

## Context

The app read the guests of a song ("feat. …") from its title and looked for them among the saved
artists. 0044 left that rule in the app. By
[0052](./0052-as-little-logic-as-possible-in-the-frontend.md) it belongs in the backend: another client
would need the same answer, and the names were compared by a second copy of the backend's rule.

## Decision

- **Each track carries `performers`:** the album's artist, then the guests its title names. A saved
  artist comes with its id and its name in the app, anyone else with a null id.
- It is worked out on every read and not stored, like the other derived values, so an artist added later
  is found, too.
- The rule stays the same: only "feat.", "ft." and "featuring" in brackets count, not the members of a unit.

## Consequences

- The songs no longer need the list of artists to show their links.
