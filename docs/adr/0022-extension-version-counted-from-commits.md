# 0022: The extension's version is counted from the commits

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

Chrome loads the extension unpacked from `dist-extension/` and updates it
with the reload icon on `chrome://extensions`. Its version stayed at 0.1.0
through fifteen commits, so the browser never showed which build was loaded,
or whether the last reload took a change. A number raised by hand would be
forgotten, because the extension changes in the same commits as the app.

## Decision

- The build computes the version (`mediamanager-web-app/scripts/extension-version.mjs`)
  and writes it into the built `manifest.json`; the source manifest's
  `version` is only a placeholder.
- The commit that added the script is 1.0.0. Every later commit (no merges)
  that changes a file of the extension's bundles raises it like Semantic
  Versioning, read from its Conventional Commit type: a breaking change
  (`!`) the major, `feat` the minor, anything else the patch number.
- Which files count comes from the build itself: every source file Vite
  bundles into the extension, also shared app code such as `ChoiceChips`,
  plus `src/extension/static/`. Tests and pages only the app uses do not
  count; package updates do not either.
- Only the number is shown, e.g. "1.3.0" on `chrome://extensions` and the
  options page; no commit or other suffix.

## Consequences

- Nobody bumps a number; the version follows the history and is the same on
  every machine for the same commit.
- The commit type of an extension change matters: a `fix` that adds a
  feature only raises the patch number.
- The build needs the git history (no shallow clone). It runs only on the
  PC, not in CI.
