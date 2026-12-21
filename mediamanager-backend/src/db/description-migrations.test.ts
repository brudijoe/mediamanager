import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import { asc, sql } from 'drizzle-orm';
import { resetTestDatabase, testDb } from '../testing/test-database.ts';
import { videosTable } from './schema.ts';

// The migrations already ran on the empty test database; run their SQL again on saved rows.
function readMigration(folder: string): string {
    return readFileSync(new URL(`../../drizzle/${folder}/migration.sql`, import.meta.url), 'utf8');
}

async function savedDescriptions(): Promise<(string | null)[]> {
    const rows = await testDb.select({ description: videosTable.description }).from(videosTable).orderBy(asc(videosTable.id));
    return rows.map((row) => row.description);
}

describe('description migrations', () => {
    beforeEach(resetTestDatabase);

    it('keeps only the title of an unchanged "Channel - Title" description', async () => {
        await testDb.insert(videosTable).values([
            { url: 'https://youtu.be/a', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'tripleS official - tripleS Mochiz' },
            { url: 'https://youtu.be/b', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'tripleS official - tripleS Mochiz (part 1)' },
            { url: 'https://youtu.be/c', title: 'tripleS Mochiz', channelName: 'tripleS official', description: 'Jahresabschluss 2025, das war lustig' },
            { url: 'https://youtu.be/d', title: 'tripleS Mochiz', channelName: null, description: 'tripleS Mochiz' },
            { url: 'https://youtu.be/e', title: 'tripleS Mochiz', channelName: 'tripleS official', description: null },
        ]);

        await testDb.execute(sql.raw(readMigration('20261221111510_description_title_only')));

        assert.deepEqual(await savedDescriptions(), [
            'tripleS Mochiz',
            'tripleS official - tripleS Mochiz (part 1)',
            'Jahresabschluss 2025, das war lustig',
            'tripleS Mochiz',
            null,
        ]);
    });

    it('turns a description that is only the title into none', async () => {
        await testDb.insert(videosTable).values([
            { url: 'https://youtu.be/a', title: 'tripleS Mochiz', description: 'tripleS Mochiz' },
            { url: 'https://youtu.be/b', title: 'tripleS Mochiz', description: 'tripleS Mochiz (part 1)' },
            { url: 'https://youtu.be/c', title: 'tripleS Mochiz', description: 'Jahresabschluss 2025, das war lustig' },
            { url: 'https://youtu.be/d', title: null, description: 'Jahresabschluss 2025, das war lustig' },
        ]);

        await testDb.execute(sql.raw(readMigration('20261221113940_description_title_to_null')));

        assert.deepEqual(await savedDescriptions(), [
            null,
            'tripleS Mochiz (part 1)',
            'Jahresabschluss 2025, das war lustig',
            'Jahresabschluss 2025, das war lustig',
        ]);
    });
});
