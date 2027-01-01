---
paths:
  - "scripts/coverage/**"
  - ".github/workflows/**"
  - "mediamanager-web-app/src/routes/{system,coverage}/**"
  - "mediamanager-web-app/vite.config.ts"
  - "mediamanager-backend/package.json"
---

# Coverage

- **Coverage history:** measured by GitHub, not by hand:
  `.github/workflows/coverage-history.yml` runs every Sunday evening (or by
  hand from the Actions tab), calls `ci.yml`, and saves the totals of three
  parts (lines, branches, functions, with ISO week, date and commit): the
  app and the extension (`src/extension/`), counted apart from the files of
  the web app's report, and the backend. Weeks measured before that have no app
  and extension ("Not measured"). It writes them to `src/routes/coverage/coverage-history.json` in the web app
  (`scripts/coverage/record-coverage.mjs`), then commits it to `main`. A week
  without new commits is skipped. **One entry per calendar week**, a second
  run in the same week replaces it (single runs differ only by a few
  hundredths). The new entry reaches the Pi with the next image build. The
  `/system/coverage` page shows "All coverage" as a `CollapsibleBox`, then one
  `LinkBox` per year (`/system/coverage/2026`), like an artist's music; each row is
  a week with the change since the week before, only from ±0.5 (smaller is
  noise). Below `sm:` the four columns do not fit, so a week shows its
  parts below each other (week, App, Extension, Backend, each naming
  itself), not side by side. The same run counts the tests that ran
  (`tests` per part, from Vitest's `coverage/test-results.json` and the
  backend's `test-results.tap`); `/system/tests` shows them per week, weeks
  before 2026-W52 have none. The minimums below stay per package (app and extension together). Pull before pushing on Monday, the workflow may have added a
  commit. Every other CI run only writes the totals into its summary
  (`write-summary.mjs`).
- **Coverage minimums:** CI fails when the coverage falls below a minimum:
  `thresholds` in `mediamanager-web-app/vite.config.ts` and the
  `--test-coverage-*` flags of `test:coverage` in
  `mediamanager-backend/package.json`, each the whole percent below the
  coverage **CI** measured (the weekly history). Local numbers differ a
  little (time zone, operating system), so take the minimums from a CI run,
  not from a local one. They guard against losing tests, they are no target:
  raise them when the coverage has grown for good, never write tests only
  for the number. The helpers have their own tests (`node --test scripts/`,
  part of `npm test` and CI).
