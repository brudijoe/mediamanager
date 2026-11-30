import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { db } from './db/index.js';
import { artistsTable, linksTable } from './db/schema.js';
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
    it('creates a member with a former status', async (t) => {
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: (values: {
                artistId: number;
                name: string;
                status: 'active' | 'former';
                aliases: string[];
            }) => ({
                returning: async () => [{
                    id: 2,
                    ...values,
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                }],
            }),
        }));

        const response = await app.request('/artists/1/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'SooMin',
                status: 'former',
                aliases: ['Soomin', '수민'],
            }),
        });

        assert.equal(response.status, 201);
        const member = await response.json();
        assert.equal(member.status, 'former');
        assert.deepEqual(member.aliases, ['수민']);
    });

    it('returns artists with their genres', async (t) => {
        const artists = [{
            id: 1,
            name: 'tripleS',
            genre: 'K-Pop',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        }];
        t.mock.method(db, 'select', () => ({
            from: () => ({ orderBy: async () => artists }),
        }));

        const response = await app.request('/artists');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            artists: [{
                ...artists[0],
                createdAt: artists[0].createdAt.toISOString(),
                updatedAt: artists[0].updatedAt.toISOString(),
                members: [],
            }],
        });
    });

    it('creates an artist with a trimmed name and genre', async (t) => {
        t.mock.method(db, 'insert', () => ({
            values: (values: { name: string; genre: string | null }) => ({
                onConflictDoNothing: () => ({
                    returning: async () => [{
                        id: 1,
                        ...values,
                        createdAt: new Date('2026-01-01T00:00:00.000Z'),
                        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                    }],
                }),
            }),
        }));

        const response = await app.request('/artists', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: ' tripleS ', genre: ' K-Pop ' }),
        });

        assert.equal(response.status, 201);
        const artist = await response.json();
        assert.equal(artist.name, 'tripleS');
        assert.equal(artist.genre, 'K-Pop');
    });

    it('does not delete an artist assigned to a link', async (t) => {
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({
                    limit: async () => [{ id: 1 }],
                }),
            }),
        }));
        t.mock.method(db, 'delete', () => {
            throw new Error('Assigned artists must not be deleted');
        });

        const response = await app.request('/artists/1', { method: 'DELETE' });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
            error: 'This artist is assigned to saved links and cannot be deleted.',
        });
    });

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
            artistId: 2,
            title: null,
            channelName: null,
            isCollaboration: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        }];
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === linksTable
                ? { orderBy: () => ({ limit: async () => links }) }
                : Promise.resolve([{ id: 2, name: 'tripleS', genre: 'K-Pop' }]),
        }));

        const response = await app.request('/links');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            links: [{
                ...links[0],
                artistName: 'tripleS',
                artistGenre: 'K-Pop',
                members: [],
                thumbnailUrl: 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg',
            }],
        });
    });

    it('creates a link after trimming and validating its URL', async (t) => {
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo';
        let insertedUrl: unknown;
        const infoHtml = 'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Channel name"}};';
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === artistsTable
                ? { where: () => ({ limit: async () => [{ id: 2, name: 'tripleS', genre: 'K-Pop' }] }) }
                : Promise.resolve([]),
        }));
        t.mock.method(globalThis, 'fetch', async () => new Response(infoHtml));
        const savedLink = {
            id: 7,
            url,
            artistId: 2,
            isCollaboration: true,
            title: 'Video title',
            channelName: 'Channel name',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        };
        t.mock.method(db, 'insert', () => ({
            values: (values: { url: string; artistId: number; isCollaboration: boolean }) => {
                insertedUrl = values.url;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [{
                            ...savedLink,
                            artistId: values.artistId,
                            isCollaboration: values.isCollaboration,
                        }],
                    }),
                };
            },
        }));

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: `  ${url}  `, artistId: 2, isCollaboration: true }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedUrl, url);
        const result = await response.json();
        assert.equal(result.thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
        assert.equal(result.channelName, 'Channel name');
        assert.equal(result.artistName, 'tripleS');
        assert.equal(result.isCollaboration, true);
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
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({
                    limit: async () => [{ id: 2, name: 'tripleS', genre: 'K-Pop' }],
                }),
            }),
        }));
        t.mock.method(globalThis, 'fetch', async () => new Response(
            'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Channel name"}};',
        ));
        t.mock.method(db, 'insert', () => ({
            values: () => ({
                onConflictDoNothing: () => ({ returning: async () => [] }),
            }),
        }));

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://youtu.be/wfaL-baiNUo', artistId: 2 }),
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
