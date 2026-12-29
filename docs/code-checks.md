# Code checks

Results of the code check (`/code-check`, see
[SKILL.md](../.claude/skills/code-check/SKILL.md)). The newest entry says from which commit the next check
starts.

## Checks

### 2026-12-29 · 5cf9b1b · the subscriptions feature (e2adfaa to 5b728fa) and all dependencies

- Fixed: one choice in a "Filters" menu (`FilterChoice`), sorting by name (`compareNames`), the
  reload after a changed subscription, the longest name of a series and the check of a highlight's members and keywords
  existed several times. The guests of a song
  come from the backend (ADR 0054). Minor updates of TanStack Query, oxlint, knip and `@hono/zod-validator`. `.nvmrc` has the Node version
  of the Dockerfiles again; Dependabot updates only those.
- Open:
  - Links from the Overview and the subscriptions know a channel only by its name. When an artist has two
    channels of the same name, they can open the wrong one (`subscribedChannelPath`). The API should deliver the channel's id.
  - `@fontsource-variable/geist` 6: the import stays the same; compare screenshots.
  - Drizzle 1.0.0-rc.6 has breaking changes (dates of `pg`, format of the snapshots); needs its own pull request.
  - Overview and subscriptions import general helpers (`useUrlParams`, `useSearchParam`, `VideoThumbnail`) from
    `routes/artists/`; they belong in `hooks/` and `components/common/`.
  - The rules dialog compares two series without the backend's `normalizeTitle`, so a second one that differs only in
    double spaces or decorated letters is rejected only on saving.

## Decided against

Suggestions the user turned down, with the reason, so they do not come up again.

- **TypeScript 7 for the web app** (2026-12-29): TanStack's ESLint plugin allows it, but uses `@typescript-eslint/utils`, which
  allows only versions below 6.1 (8.79.0). Suggest it again when `npm view @typescript-eslint/utils peerDependencies` allows 7.
