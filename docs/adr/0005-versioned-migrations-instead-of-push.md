# 0005: Versioned migrations instead of `drizzle-kit push`

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

The database schema was applied with `drizzle-kit push`, run from a separate
migration image during the deploy. Drizzle documents push as a valid flow,
also in production, but in this setup it had drawbacks:

- Push compares `schema.ts` with the live database and works out the SQL at
  deploy time. Nobody reviews that SQL.
- For a rename or a data-loss change, push asks interactively. In the
  container during an Ansible deploy, nobody can answer.
- There is no history of schema changes, and data changes (seeds, filling a
  new column) cannot be expressed.

## Decision

The schema lives as SQL migrations in `mediamanager-backend/drizzle/`, made
with `npm --prefix mediamanager-backend run db:generate` and committed with
the schema change. The backend applies missing migrations with `migrate()` at
startup, before the server listens (`src/db/migrate.ts`).

A database that was set up with push (the Pi until December 2026, older
backups) is taken over automatically: the first migration is recorded as
applied without running it. This uses drizzle's `init` option, which is
missing from the public types.

`db:push` stays for local experiments only.

## Consequences

- The SQL that runs on the Pi is the SQL that was read and committed.
- Renames are decided at the desk when running `db:generate`, not in a
  container.
- CI fails when `schema.ts` changes without a migration.
- The separate migration image and its deploy steps are gone.
- If the database is not reachable at startup, the backend exits and Docker
  restarts it. The deploy waits for `/health`, so a failed migration fails
  the deploy instead of hiding in a restart loop.
- A committed migration is never edited; a fix is a new migration.
- Restoring a backup from before this change onto a database that already has
  a migration history keeps that history. This is only a problem if the
  schema changed in between.
