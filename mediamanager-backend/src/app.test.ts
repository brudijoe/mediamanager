import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { db } from './db/index.js';
import app from './app.js';
import { getYouTubeVideoId } from './lib/youtube.js';

describe('YouTube helpers', () => {
    it('recognizes common YouTube video URLs', () => {
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://youtu.be/wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=F4hDOZJ3Q2s'), 'F4hDOZJ3Q2s');
        assert.equal(getYouTubeVideoId('https://example.com/video'), null);
    });
});

describe('backend routes', () => {
    it('returns operational status when the database responds', async (t) => {
        t.mock.method(db, 'execute', async () => undefined);

        const response = await app.request('/health');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'operational');
        assert.deepEqual(body.checks, { api: 'ok', database: 'ok' });
    });

    it('returns degraded status when the database fails', async (t) => {
        t.mock.method(db, 'execute', async () => {
            throw new Error('database unavailable');
        });

        const response = await app.request('/health');

        assert.equal(response.status, 503);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'error' });
    });

    it('returns saved links with a derived thumbnail URL', async (t) => {
        const links = [{
            id: 1,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: null,
            channelName: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        }];
        t.mock.method(db, 'select', () => ({
            from: () => ({
                orderBy: () => ({ limit: async () => links }),
            }),
        }));

        const response = await app.request('/links');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            links: [{
                ...links[0],
                thumbnailUrl: 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg',
            }],
        });
    });

    it('creates a link after trimming and validating its URL', async (t) => {
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo';
        let insertedUrl: unknown;
        const savedLink = {
            id: 7,
            url,
            title: null,
            channelName: null,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        };
        t.mock.method(db, 'insert', () => ({
            values: (values: { url: string }) => {
                insertedUrl = values.url;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [savedLink],
                    }),
                };
            },
        }));

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: `  ${url}  ` }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedUrl, url);
        assert.equal((await response.json()).thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
    });

    it('rejects invalid URLs without inserting a link', async (t) => {
        t.mock.method(db, 'insert', () => {
            throw new Error('An invalid URL should not be inserted');
        });

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://example.com/video' }),
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), {
            error: 'Please provide a valid YouTube video URL.',
        });
    });

    it('rejects duplicate URLs', async (t) => {
        t.mock.method(db, 'insert', () => ({
            values: () => ({
                onConflictDoNothing: () => ({ returning: async () => [] }),
            }),
        }));

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://youtu.be/wfaL-baiNUo' }),
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
            error: 'This link has already been added.',
        });
    });

    it('deletes a link and returns no content', async (t) => {
        t.mock.method(db, 'delete', () => ({ where: async () => undefined }));

        const response = await app.request('/links/123', { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.equal(await response.text(), '');
    });
});
