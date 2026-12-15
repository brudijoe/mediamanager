// Loaded with --import before a test file (see the "test:db" script). It swaps the
// real database in src/db/index.ts for PGlite, an in-memory Postgres, so tests run
// the real queries without a database server. Every test file runs in its own
// process and therefore gets its own empty database.
//
// It has to be a preload: once a test file is loaded, its imports are already
// resolved, and mock.module could no longer replace src/db/index.ts.
import { after, mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

export const testDb = drizzle({ client: new PGlite() });

// The same migrations as in production, so the tests see the real schema.
await migrate(testDb, {
    migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
});

mock.module(new URL('../db/index.ts', import.meta.url).href, {
    namedExports: { db: testDb },
});

// An open PGlite keeps the process alive for about 10 more seconds after the last test.
after(() => testDb.$client.close());

/** Empties every table and restarts the ids at 1. Call it before each test. */
export async function resetTestDatabase() {
    const result = await testDb.execute<{ tablename: string }>(
        sql`select tablename from pg_tables where schemaname = 'public'`,
    );
    const tableNames = result.rows.map((row) => `"${row.tablename}"`).join(', ');
    await testDb.execute(sql.raw(`truncate ${tableNames} restart identity cascade`));
}
