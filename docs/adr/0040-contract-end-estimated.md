# 0040: The end of a contract is estimated from the debut

- **Status:** Accepted; calculated in the backend since [0044](./0044-derived-values-from-the-backend.md)
- **Date:** 2026-12-25

## Context

The user wants to see on an artist's details when the contract may end, because
many groups split up around that time ("7-year curse"). The real dates are
rarely public.

Korea's standard contract for singers limits the first contract to 7 years
(since the revision of June 2024 without exception, longer only with a written
extension). The time starts at the date in the contract, not by law at the debut.

## Decision

- **"Contract end" is 7 years after the debut**, always marked as an estimate
  ("est. 13.02.2030"). It is calculated in the app (`lib/contract-end.ts`) and
  not saved, so there is nothing to maintain.
- **An active artist past that date shows "likely renewed".** How long a new
  contract runs differs (often 3 to 5 years), so no second end is guessed.
- **Disbanded artists and artists without a debut date have no such row.**

## Consequences

- The estimate is wrong for project groups from audition shows (about 2.5
  years, e.g. IZ*ONE and Kep1er) and can be wrong for artists who had a
  contract before, such as soloists from a group.
- If the known dates become important, an optional date per artist can take the
  place of the estimate.
