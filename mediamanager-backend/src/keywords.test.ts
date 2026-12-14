import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { db } from './db/index.js';
import { keywordsTable, videosTable, videoHighlightsTable } from './db/schema.js';
import app from './app.js';
import { ensureKeywords } from './keywords.js';
import { DEFAULT_KEYWORDS } from './lib/keywords.js';

type Row = Record<string, unknown>;

/**
 * Mocks `db.select()` with fixed rows per table. Works for every query shape
 * used in keywords.ts: awaited directly, with `orderBy`, `where` or `where().limit()`.
 * `keywordLookups` answers the `where(...).limit(1)` lookups of single keywords in order.
 */
function mockSelect(t: TestContext, rows: Map<unknown, Row[]>, keywordLookups: Row[][] = []) {
    t.mock.method(db, 'select', () => ({
        from: (table: unknown) => {
            const tableRows = rows.get(table) ?? [];
            const result = Promise.resolve(tableRows);
            return Object.assign(result, {
                orderBy: async () => tableRows,
                where: () => Object.assign(Promise.resolve(tableRows), {
                    limit: async () => keywordLookups.shift() ?? [],
                }),
            });
        },
    }));
}

/** Records which tables a transaction updates or deletes from. */
function mockTransaction(t: TestContext) {
    const calls: string[] = [];
    const tableName = (table: unknown) => {
        if (table === keywordsTable) return 'keywords';
        if (table === videosTable) return 'videos';
        if (table === videoHighlightsTable) return 'highlights';
        return 'unknown';
    };
    t.mock.method(db, 'transaction', async (callback: (transaction: unknown) => Promise<unknown>) => callback({
        update: (table: unknown) => ({
            set: () => ({
                where: async () => {
                    calls.push(`update ${tableName(table)}`);
                },
            }),
        }),
        delete: (table: unknown) => ({
            where: async () => {
                calls.push(`delete ${tableName(table)}`);
            },
        }),
    }));
    return calls;
}

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

describe('keywords API', () => {
    it('lists keywords with their usage', async (t) => {
        mockSelect(t, new Map<unknown, Row[]>([
            [keywordsTable, [{ id: 1, name: 'cute' }, { id: 2, name: 'funny' }]],
            [videosTable, [{ id: 7, keywords: ['funny'] }]],
            [videoHighlightsTable, [{ videoId: 8, keywords: ['funny'] }]],
        ]));

        const response = await app.request('/keywords');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            keywords: [
                { id: 1, name: 'cute', videoCount: 0, highlightCount: 0 },
                { id: 2, name: 'funny', videoCount: 2, highlightCount: 1 },
            ],
        });
    });

    it('creates a keyword with a cleaned up name', async (t) => {
        mockSelect(t, new Map(), [[]]);
        let insertedValues: unknown;
        t.mock.method(db, 'insert', () => ({
            values: (values: Row) => {
                insertedValues = values;
                return { returning: async () => [{ id: 3, ...values }] };
            },
        }));

        const response = await jsonRequest('/keywords', 'POST', { name: '  Bickering ' });

        assert.equal(response.status, 201);
        assert.deepEqual(insertedValues, { name: 'bickering' });
        assert.deepEqual(await response.json(), { id: 3, name: 'bickering', videoCount: 0, highlightCount: 0 });
    });

    it('rejects an empty or duplicate keyword', async (t) => {
        const emptyResponse = await jsonRequest('/keywords', 'POST', { name: '  ' });
        assert.equal(emptyResponse.status, 400);

        mockSelect(t, new Map(), [[{ id: 1, name: 'funny' }]]);
        const duplicateResponse = await jsonRequest('/keywords', 'POST', { name: 'Funny' });
        assert.equal(duplicateResponse.status, 409);
        assert.deepEqual(await duplicateResponse.json(), { error: 'The keyword "funny" already exists.' });
    });

    it('renames a keyword on the keyword, every video and every highlight', async (t) => {
        // First lookup: the keyword by id. Second: no keyword with the new name yet.
        mockSelect(t, new Map(), [[{ id: 1, name: 'dramatic' }], []]);
        const calls = mockTransaction(t);

        const response = await jsonRequest('/keywords/1', 'PATCH', { name: 'Drama' });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { id: 1, name: 'drama' });
        assert.deepEqual(calls, ['update keywords', 'update videos', 'update highlights']);
    });

    it('does not rename a keyword to one that already exists', async (t) => {
        mockSelect(t, new Map(), [[{ id: 1, name: 'dramatic' }], [{ id: 2, name: 'sad' }]]);
        const calls = mockTransaction(t);

        const response = await jsonRequest('/keywords/1', 'PATCH', { name: 'sad' });

        assert.equal(response.status, 409);
        assert.deepEqual(calls, []);
    });

    it('answers 404 when renaming an unknown keyword', async (t) => {
        mockSelect(t, new Map(), [[]]);

        const response = await jsonRequest('/keywords/99', 'PATCH', { name: 'drama' });

        assert.equal(response.status, 404);
    });

    it('does not allow deleting keywords', async () => {
        const response = await app.request('/keywords/1', { method: 'DELETE' });

        assert.equal(response.status, 404);
    });
});

describe('ensureKeywords', () => {
    function mockInsert(t: TestContext) {
        const inserted: string[] = [];
        t.mock.method(db, 'insert', () => ({
            values: (values: { name: string }[]) => {
                inserted.push(...values.map((value) => value.name));
                return { onConflictDoNothing: async () => undefined };
            },
        }));
        return inserted;
    }

    it('fills an empty table with the default keywords and the used ones', async (t) => {
        mockSelect(t, new Map<unknown, Row[]>([
            [keywordsTable, []],
            [videosTable, [{ keywords: ['funny', 'bickering'] }]],
            [videoHighlightsTable, []],
        ]));
        const inserted = mockInsert(t);

        await ensureKeywords();

        assert.deepEqual(inserted, [...DEFAULT_KEYWORDS, 'bickering']);
    });

    it('only adds used keywords that are missing once the table has keywords', async (t) => {
        mockSelect(t, new Map<unknown, Row[]>([
            [keywordsTable, [{ name: 'funny' }]],
            [videosTable, [{ keywords: ['funny'] }]],
            [videoHighlightsTable, [{ keywords: ['bickering'] }]],
        ]));
        const inserted = mockInsert(t);

        await ensureKeywords();

        // Deleted default keywords such as "dramatic" do not come back.
        assert.deepEqual(inserted, ['bickering']);
    });
});
