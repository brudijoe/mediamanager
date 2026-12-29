---
name: code-check
description: Check Mediamanager's code for best practices, reuse, proper use of our libraries, logic that belongs in the backend, useful tests and outdated dependencies. Use when the user asks for a code check ("Code-Check", "Code durchforsten", "aufräumen"), usually after a large feature. Never start it unasked.
---

# Code check

Goal: the code stays easy to understand, and nothing is built twice. The rules are in
`CLAUDE.md` and `docs/adr/`; this file only says how to check them, so it does not repeat them.

## 1. Choose the scope

| The user says | Check |
| --- | --- |
| nothing more, or "after feature X" | What changed since the last check, and what this code touches |
| "all" / "alles" | The whole app, one area after the other: backend, app, extension, scripts |
| an area or a topic ("only the tests", "Music") | Only that |

The last check is the newest entry in `docs/code-checks.md`; list the changes with
`git diff --stat <commit>..HEAD`. Without an entry, use the commits of the last large feature and
say which ones you took.

Read before you start:

- `CLAUDE.md` and the records in `docs/adr/` about the code you check. What they decided is not a finding.
- "Decided against" in `docs/code-checks.md`. Do not suggest these again unless the reason no longer holds.

## 2. Let the tools look first

Run them at the same time, they do not depend on each other. They need `npm ci` in the root and
in both packages.

- `npm --prefix mediamanager-web-app run lint`
- `npm --prefix mediamanager-web-app run build` and `npm --prefix mediamanager-backend run build`
- `npm run knip` (hints, check each one before deleting anything)
- `npx --yes jscpd@4 mediamanager-web-app/src mediamanager-backend/src --min-tokens 70 --reporters console --ignore "**/generated/**,**/ui/**,**/fixtures/**"`
  (copied code)
- `npm outdated` and `npm audit` in the root and in both packages. `npm outdated` ends with exit
  code 1 when it lists something; that is not an error.

## 3. Read the code

The tools do not find the important things. Read the code in the scope with these questions.

**Logic in the frontend (rule 8, ADR 0052).** Look in `src/lib/`, `src/hooks/`, `src/extension/lib/` and
at `filter`, `reduce`, `sort` and `find` in components. For each rule: would another client need the
same answer? Then it belongs in the backend. Look also for a rule that exists on both sides
("Same rules as …" in a comment). Searching, filtering and sorting a loaded list for display stays.

**Reuse.** Does `components/common/`, `components/ui/`, `src/lib/` or `src/hooks/` already have it? Does a new
component look or work like an existing one? Is the same block in two routes of the backend? Two
similar places may stay; share the code when they must always change together.

**Our libraries instead of our own solutions.** Compare with what the installed version can do, and
read its current documentation instead of trusting your memory:

| Library | Typical own solutions |
| --- | --- |
| TanStack Query | `useEffect` + `useState` to load data, own caches or loading flags, copied query keys |
| React Router | own parsing of the URL, `window.location` |
| shadcn / Base UI | own dialogs, menus, focus or keyboard handling, a styled `<div>` that is a button |
| date-fns | millisecond math, `Intl.DateTimeFormat` |
| Tailwind | own CSS, raw colors, custom breakpoints |
| Hono + Zod | `context.req.json()`, checks by hand that a schema can do, repeated error answers |
| Drizzle | raw SQL without need, a query inside a loop, several writes without a transaction |
| openapi-fetch | hand-written DTOs, casts, `fetch` |

A small helper of our own is better than a new dependency. A new library or a new shadcn
component needs the user's permission.

**Tests.** Would the test fail if the behavior broke? Look for tests that only check styling, a mock
or the implementation, for the same case tested twice, for waiting with a fixed time, for skipped tests,
and for rules without a test (first of all in the backend). Is every backend test file listed in
`test:unit` or `test:db`? Delete a test only when you can say which other test covers the behavior.

**Easy to understand.** Files and functions that do several things (`videos.ts`, `artists.ts` and
`video-card.tsx` are the largest), unclear names, nested conditions, comments that say what
instead of why or are no longer true. Length alone is not a finding.

**Safety and speed.** Input that is not validated, errors that are swallowed, secrets in the code or the
log, `any`, `as` and `@ts-ignore`, missing indexes for frequent queries, lists that load more than they show.

**Documentation.** Do `CLAUDE.md`, `README.md` (also the `erDiagram`) and `openapi.yaml` still say what the
code does? Does a rule in `CLAUDE.md` contradict another one or describe something that is gone?

## 4. Check the dependencies

Dependabot opens weekly pull requests for minor and patch updates, so look at its open ones first and do not
do the same update twice. What is left for this check:

- **Small updates** ("Wanted" is newer than "Current"): do them in this check when no Dependabot pull
  request has them. Raise the minimum in `package.json`, too.
- **Major updates:** do not install them. Read the release notes and report what changes for us, how much work it is, and
  whether it is worth it now.
- **`npm audit`:** report every finding with its severity and whether our code is affected. Never run
  `npm audit fix --force`.
- **Same version everywhere:** Node in `.nvmrc` and both Dockerfiles; packages used by both sides.
- **Unmaintained or no longer needed** packages.

Known traps:

- **Drizzle** runs on a 1.0 release candidate, so "Latest" (0.x) is *older*: never "update" to it. Compare with
  `npm view drizzle-orm dist-tags.rc`. `drizzle-orm` and `drizzle-kit` always get the same version.
- **TypeScript** differs on purpose: the root needs version 5 for `openapi-typescript` (ADR 0031). Do not align
  the three packages just to make them equal. The web app stays on version 6 while `@typescript-eslint/utils`
  (used by TanStack's ESLint plugin) allows no 7. A passing type check is not enough: look at the peer dependencies in
  `package-lock.json` before you suggest a major update.
- `openapi-typescript` and `openapi-fetch` are frozen on purpose (ADR 0031); check only whether its
  "Revisit" conditions are met.

## 5. Check every finding, then sort it

Read the code around a finding and its callers before you report it. Leave out matters of taste. A check that
finds little is a good result; do not invent work.

- **Fix now:** small, clearly better, and nothing changes for the user: copied code, dead code, a library
  function instead of our own, a wrong comment, a missing test, small updates.
- **Ask first:** everything that changes the API, the database, the design or the behavior, moves logic to
  the backend, needs a new dependency or a major update, or touches many files. Describe it, do not start it.

If the user only asks for a report, change nothing.

## 6. Verify

- Run the tests, lint, type check and `npm run knip` as in rule 3 of `CLAUDE.md`. A refactoring that needs changed
  expectations in a test has changed the behavior: stop and look.
- One topic per commit (`COMMIT_CONVENTION.md`), updates apart from code. Commit only when asked; in a cloud session the
  result is a pull request, never a push to `main`.

## 7. Save and report

Add an entry at the top of `docs/code-checks.md` (date, commit, scope, what was fixed, what is
open). When the user turns a suggestion down, add it with the reason to "Decided against".

Report in the user's language, short and in this order:

1. One sentence: how good is the state?
2. What was fixed.
3. What needs a decision, the most useful first, at most five: where (`file:line`), what is wrong, what you
   suggest, how much work it is. Count the rest in one sentence.
4. Dependencies: updated, waiting, and majors with your advice.
5. What was not checked, and any check that failed.
