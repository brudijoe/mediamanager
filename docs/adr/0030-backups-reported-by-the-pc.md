# 0030: The PC reports each backup to the app

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The PC downloads a database dump and the pictures from the Pi at its first
logon of a day (`scripts/backup/invoke-backup.ps1`). A failed run sends an
ntfy notification, but a run that never starts (the scheduled task is gone,
the PC was not used, the `.env` changed) sends nothing. Nobody would notice
until a backup is needed.

The System page ([0029](./0029-system-page-for-the-developer.md)) is the place
to see it. The time could come from the Pi (the backup command writes a file
when it sends a dump) or from the PC.

## Decision

- **The PC reports it:** once the dump is checked (`PGDMP`) and the pictures
  are unpacked, `invoke-backup.ps1` calls `POST /api/system/backups` at
  `MEDIAMANAGER_URL` from its `.env`. Only the PC knows that the backup
  arrived whole; the Pi only knows that it sent something.
- **One row per backup** in the table `backups` (`finished_at`), set by the
  backend in UTC. `GET /health` returns the newest as `lastBackupAt`, so the
  header knows it on every page without the heavier `GET /system`.
- **The header's status dot includes the backup:** amber when the last backup
  is more than 2 days old (a day without the PC is normal), red after a week,
  like an offline database or backend. ntfy only reports a run that started
  and failed; the dot also shows a run that never started (the task is gone,
  the PC was not used, a broken `.env`, which fails before the script even
  knows the ntfy topic). Before the first report the dot stays green, so it
  is not amber in development forever.
- **System › Backup** (`/system/backup`, its own card on `/system`) and the
  status card show the age in the same traffic light and say why the dot is
  amber or red.
- Live updates reload the health check too, so the dot turns green as soon as
  the PC reports a new backup.
- A failed report only goes into the backup's log: the backup itself is saved.
- No change in the homelab repo, and the request needs no key: the Pi is only
  reachable in the home network ([0001](./0001-home-network-only-no-auth.md)).

## Consequences

- A backup that stopped running shows as an amber or red dot on every page.
- `MEDIAMANAGER_URL` has to be set in the PC's `.env`; without it the Backup
  page says "None yet" and how to set it up, and the dot stays green.
- A restored database lacks the reports made after its dump; the next backup
  adds a new one.
