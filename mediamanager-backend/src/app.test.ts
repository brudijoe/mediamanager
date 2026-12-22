import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { db } from './db/index.js';
import app, { MAX_BODY_BYTES, MAX_PICTURE_BODY_BYTES } from './app.js';
import { MAX_KEYWORDS_PER_ITEM, MAX_MEMBERS_PER_ITEM } from './videos.js';
import { MAX_KEYWORD_LENGTH } from './lib/keywords.js';
import { MAX_URL_LENGTH } from './lib/validation.js';

describe('Error handling', () => {
    it('answers an unexpected database error with 503 and logs it', async (t) => {
        t.mock.method(db, 'select', () => {
            throw new Error('connection refused');
        });
        const logged = t.mock.method(console, 'error', () => {});

        const response = await app.request('/keywords');

        assert.equal(response.status, 503);
        // The same `{ error }` shape as every other error, so the frontend can show it.
        assert.deepEqual(await response.json(), { error: 'The database is unavailable.' });
        assert.equal(logged.mock.callCount(), 1);
    });

    it('answers a body that is not valid JSON with 400 and an error message', async () => {
        const response = await app.request('/keywords', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{ not json',
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Malformed JSON in request body' });
    });
});

describe('Request limits', () => {
    // Every database call fails the test: input over a limit must be rejected before it.
    function forbidDatabase(t: TestContext) {
        for (const method of ['select', 'insert', 'update', 'delete', 'transaction'] as const) {
            t.mock.method(db, method, () => {
                throw new Error(`db.${method} must not be called for input over a limit.`);
            });
        }
    }

    function jsonRequest(method: string, body: unknown) {
        return {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        };
    }

    const validVideoDetails = {
        description: 'A description',
        publishedAt: null,
        rating: null,
        skipped: false,
        status: 'to-watch',
        artistId: null,
        isCollaboration: false,
        memberIds: [],
        keywords: [],
    };

    const validHighlight = {
        description: 'A highlight',
        positionSeconds: 30,
        endSeconds: null,
        rating: null,
        memberIds: [],
        keywords: [],
    };

    // ids 1, 2, 3, …: unique, so only the count is over the limit.
    function idsUpTo(count: number) {
        return Array.from({ length: count }, (_, index) => index + 1);
    }

    function keywordsUpTo(count: number) {
        return Array.from({ length: count }, (_, index) => `keyword ${index + 1}`);
    }

    it('answers a body larger than the limit with 413', async (t) => {
        forbidDatabase(t);

        const response = await app.request('/videos/8', jsonRequest('PATCH', {
            ...validVideoDetails,
            description: 'a'.repeat(MAX_BODY_BYTES),
        }));

        assert.equal(response.status, 413);
        assert.deepEqual(await response.json(), { error: 'The request is too large.' });
    });

    it('answers a highlight picture larger than its own limit with 413', async (t) => {
        forbidDatabase(t);

        const response = await app.request('/videos/8/highlights/3/image', jsonRequest('PUT', {
            image: 'a'.repeat(MAX_PICTURE_BODY_BYTES),
        }));

        assert.equal(response.status, 413);
    });

    it('rejects a video URL longer than the limit', async (t) => {
        forbidDatabase(t);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube must not be called for input over a limit.');
        });
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo&x=';
        const longUrl = url + 'a'.repeat(MAX_URL_LENGTH - url.length + 1);

        const response = await app.request('/videos', jsonRequest('POST', { url: longUrl }));

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Please provide a valid YouTube video URL.' });
    });

    it('rejects video details with too many members or keywords', async (t) => {
        forbidDatabase(t);

        for (const details of [
            { memberIds: idsUpTo(MAX_MEMBERS_PER_ITEM + 1) },
            { keywords: keywordsUpTo(MAX_KEYWORDS_PER_ITEM + 1) },
            { keywords: ['a'.repeat(MAX_KEYWORD_LENGTH + 1)] },
        ]) {
            const response = await app.request('/videos/8', jsonRequest('PATCH', { ...validVideoDetails, ...details }));
            assert.equal(response.status, 400, JSON.stringify(details).slice(0, 80));
        }
    });

    it('rejects a highlight with too many members or keywords', async (t) => {
        forbidDatabase(t);

        for (const highlight of [
            { memberIds: idsUpTo(MAX_MEMBERS_PER_ITEM + 1) },
            { keywords: keywordsUpTo(MAX_KEYWORDS_PER_ITEM + 1) },
            { description: 'a'.repeat(5001) },
        ]) {
            const response = await app.request('/videos/8/highlights', jsonRequest('POST', { ...validHighlight, ...highlight }));
            assert.equal(response.status, 400, JSON.stringify(highlight).slice(0, 80));
        }
    });
});
