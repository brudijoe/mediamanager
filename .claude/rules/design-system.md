---
paths:
  - "mediamanager-web-app/src/routes/{system,coverage}/**"
---

# Design of the System pages

- **System page** (`/system`, ADR 0029): facts for the developer, not for
  daily use, built like an artist's page: the breadcrumb "System" alone
  (`sr-only` h1), so nothing changes its look when "› Status" joins it, and one
  colored `SectionCard` per part (Status, Storage, Backup, Raspberry Pi, Coverage, Tests),
  each its own page under `routes/system/` with `SystemPageHeader`
  (breadcrumb `System › …`, `sr-only` h1). Storage and Raspberry Pi load
  `GET /system` (`useSystem`); the overview passes `throwOnError: false`,
  so Status still opens while the database is down. Disk space and CPU
  temperature use the traffic light (`system-format.ts`). Storage stacks its
  cards (Disk, Pictures, Database) on every screen; the disk names its device
  and folder from `/proc/self/mountinfo`. In development (no commit in
  `GET /health`, `isDevelopment` of `useHealth`) the backend would report the
  PC and never gets a backup report, so Raspberry Pi, Backup and Storage's
  disk show an `InfoAlert` instead of the facts, and their cards on the
  overview say "Only in production" (so does "Last backup" on Status). Backup reads `lastBackupAt` from
  `GET /health` (ADR 0030); the header's status dot turns amber after 2 days
  without a backup and red after a week (`useSystemState`). Old `/coverage`
  links are sent to `/system/coverage`.
  Every System page looks the same: cards as wide as the page, one below the
  other, on every screen. Facts are `SystemFact`s in a `SystemCard`
  (`@/components/common/system-card`): muted label at the left edge, value at
  the right edge, without icons, a line between the rows and a hover
  background like in a table. The lines are inset by 8px like in the tags
  table, never edge to edge. No title on a page with only one card
  (the breadcrumb names it); a hint goes below the rows as an `InfoAlert` or
  `WarningAlert` in a `SystemNote`, never as plain gray text. Coverage and Tests share `WeekTable` (`routes/coverage/week-table.tsx`);
  stacked on a phone, their numbers sit at the right edge, too. `DetailRow`
  and `FactsCard` stay for the detail pages (artist, member, video, channel). The
  "Rewatch this video?" dialog lists its times with the same rows.
