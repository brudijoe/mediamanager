import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import { asc, sql } from 'drizzle-orm';
import { resetTestDatabase, testDb } from '../testing/test-database.ts';
import { videosTable } from './schema.ts';

// The migration already ran on the empty test database; run its SQL again on saved rows.
const migration = readFileSync(
    new URL('../../drizzle/20261221111510_description_title_only/migration.sql', import.meta.url),
    'utf8',
);

describe('migration description_title_only', () => {
    beforeEach(resetTestDatabase);

    it('keeps only the title of an unchanged "Channel - Title" description', async () => {
        await testDb.insert(videosTable).values([
            { url: 'https://youtu.be/a', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'tripleS official - tripleS Mochiz' },
            { url: 'https://youtu.be/b', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'tripleS official - tripleS Mochiz (part 1)' },
            { url: 'https://youtu.be/c', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'Jahresabschluss 2025, das war lustig' },
            { url: 'https://youtu.be/d', title: 'tripleS Mochiz', channelName: null, description: 'tripleS Mochiz' },
            { url: 'https://youtu.be/e', title: 'tripleS Mochiz', channelName: 'tripleS official', description: null },
        ]);

        await testDb.execute(sql.raw(migration));

        const rows = await testDb.select({ description: videosTable.description }).from(videosTable).orderBy(asc(videosTable.id));
        assert.deepEqual(rows.map((row) => row.description), [
            'tripleS Mochiz',
            'tripleS official - tripleS Mochiz (part 1)',
            'Jahresabschluss 2025, das war lustig',
            'tripleS Mochiz',
            null,
        ]);
    });
});
