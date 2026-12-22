# 0031: The app calls the API through openapi-fetch, typed from openapi.yaml

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The app's API functions (`src/api/`) called `fetch` by hand. Each file read
errors its own way, and the answers were cast with `as`, so a path or body
that no longer matched `openapi.yaml` only failed at runtime. The types of
`openapi.yaml` are already generated with openapi-typescript
(`npm run openapi:types`), and the tests' fake backend is typed with them
(openapi-msw).

openapi-fetch is the typed `fetch` client of the same project. On 2026-09-19
its maintainer put openapi-typescript into maintenance mode: no more updates,
no security fixes, "please migrate", but no successor named yet
([openapi-typescript#2874](https://github.com/openapi-ts/openapi-typescript/issues/2874)).
openapi-fetch lives in the same repository. The generator also needs
TypeScript's compiler API, which TypeScript 7 no longer ships; the generated
types and openapi-fetch are not affected. The alternatives were not ready:
Hey API does not run on TypeScript 7 yet, the fork openapi-typesafe is a
release candidate with one maintainer, Orval and Kubb generate whole SDKs or
hooks we already have, and Hono's RPC client would need every route chained
and would leave `openapi.yaml` unchecked.

## Decision

- **openapi-fetch for every call** to the backend. `src/api/client.ts` creates
  the client (`api`, with `/api` as the base; `rootApi` for `GET /health`) and
  turns failed answers into `ApiError` in one place: `request` and `unwrap`,
  the backend's message, the saved item's id for a 409 (`AlreadyAddedError`),
  else "what failed (status)". The API functions only name the path, the
  parameters and the body.
- **Types come from `openapi.yaml`** as before; no hand-written DTOs or casts
  in `src/api/`.
- **Both tools are kept although they are frozen.** Their published versions
  keep working, openapi-fetch is about 6 kB of stable code, and we already
  depended on openapi-typescript. Only `client.ts` uses openapi-fetch
  directly, so a later switch changes mainly that file.
- **The generator runs on TypeScript 5** (the root `package.json`), not on the
  web app's or the backend's version.
- **Revisit** when the repository root moves to TypeScript 7, when the
  maintainer names a successor, or when a security issue is reported; then
  replace the generator (e.g. Hey API or a maintained fork) and, if needed,
  `client.ts`.

## Consequences

- A call with a wrong path, parameter or body fails the type check. Which path
  a function calls is no longer tested per function; `client.test.ts` tests
  the shared error handling, the pages test the calls through MSW.
- The app shows the backend's message for every failed answer, also where it
  used to show only "Failed to … (503)".
- A schema `default` makes the field required in the generated input type
  (e.g. `gender` and `status` of `ArtistInput`), so the app always sends it.
- Two frozen dependencies stay in the build until the revisit above.
