import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './index.js';

// drizzle/ sits next to src/ and dist/, so this path works both with tsx and in the
// built Docker image, no matter which folder the process was started from.
const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

type DatabaseState = 'empty' | 'set-up-with-push' | 'migrated';

async function readDatabaseState(): Promise<DatabaseState> {
    // Checks for "links" on purpose: databases from the push era still have that
    // table, which a later migration renamed to "videos".
    const result = await db.execute<{ has_tables: boolean; has_history: boolean }>(sql`
        select
            to_regclass('public.links') is not null as has_tables,
            to_regclass('drizzle.__drizzle_migrations') is not null as has_history
    `);
    const { has_tables, has_history } = result.rows[0];

    if (has_history) {
        return 'migrated';
    }
    if (has_tables) {
        return 'set-up-with-push';
    }
    return 'empty';
}

// Until December 2026 the schema was applied with `drizzle-kit push`, so these
// databases (the Pi, older backups) already have every table of the first
// migration but no migration history. `init` records the first migration as
// applied without running it. Drizzle uses this option for `drizzle-kit pull --init`;
// it is missing from the public types, hence the cast.
async function recordFirstMigrationAsApplied() {
    const config = { migrationsFolder, init: true };
    const failure = await migrate(db, config as Parameters<typeof migrate>[1]);
    if (failure) {
        throw new Error(
            `Could not take over the database that was set up with drizzle-kit push (${failure.exitCode}). ` +
            'This works only while drizzle/ holds a single migration: deploy that version first.',
        );
    }
}

// Brings the database schema up to date. Runs before the server starts, so the
// code never meets an older schema.
export async function runMigrations() {
    const state = await readDatabaseState();
    if (state === 'set-up-with-push') {
        console.log('Database was set up with drizzle-kit push; recording the first migration as applied.');
        await recordFirstMigrationAsApplied();
    }

    await migrate(db, { migrationsFolder });
}
