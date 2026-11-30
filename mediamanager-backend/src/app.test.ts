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
        const requestedUrls: string[] = [];
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const url = String(input);
            requestedUrls.push(url);
            return url.endsWith('/health')
                ? Response.json({ status: 'operational' })
                : Response.json({ error: 'Please provide a valid YouTube video URL.' }, { status: 400 });
        });

        const response = await app.request('/health');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'operational');
        assert.deepEqual(body.checks, { api: 'ok', database: 'ok', subchecker: 'ok' });
        assert.ok(requestedUrls.some((url) => url.endsWith('/health')));
        assert.ok(requestedUrls.some((url) => url.endsWith('/links/lookup')));
    });

    it('returns degraded status when the database fails', async (t) => {
        t.mock.method(db, 'execute', async () => {
            throw new Error('database unavailable');
        });
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) =>
            String(input).endsWith('/health')
                ? Response.json({ status: 'operational' })
                : Response.json({ error: 'Please provide a valid YouTube video URL.' }, { status: 400 }),
        );

        const response = await app.request('/health');

        assert.equal(response.status, 503);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'error', subchecker: 'ok' });
    });

    it('reports Subchecker as unavailable without taking Mediamanager offline', async (t) => {
        t.mock.method(db, 'execute', async () => undefined);
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));

        const response = await app.request('/health');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'ok', subchecker: 'error' });
    });

    it('reports Subchecker unavailable when its lookup route is missing', async (t) => {
        t.mock.method(db, 'execute', async () => undefined);
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) =>
            String(input).endsWith('/health')
                ? Response.json({ status: 'operational' })
                : new Response(null, { status: 404 }),
        );

        const response = await app.request('/health');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'ok', subchecker: 'error' });
    });

    it('returns saved links with a derived thumbnail URL', async (t) => {
        const links = [{
            id: 1,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            artistId: 2,
            title: null,
            channelName: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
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
                subtitleCheckedAt: null,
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
        let lookupEndpoint = '';
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === artistsTable
                ? { where: () => ({ limit: async () => [{ id: 2, name: 'tripleS', genre: 'K-Pop' }] }) }
                : Promise.resolve([]),
        }));
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            lookupEndpoint = String(input);
            return Response.json({
                title: 'Video title',
                channelName: 'Channel name',
                englishSubtitles: true,
            });
        });
        const savedLink = {
            id: 7,
            url,
            artistId: 2,
            isCollaboration: true,
            title: 'Video title',
            channelName: 'Channel name',
            englishSubtitles: true,
            subtitleCheckedAt: new Date('2026-01-01T00:00:00.000Z'),
            subtitleCheckFailed: false,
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
        assert.ok(lookupEndpoint.endsWith('/links/lookup'));
        const result = await response.json();
        assert.equal(result.thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
        assert.equal(result.channelName, 'Channel name');
        assert.equal(result.artistName, 'tripleS');
        assert.equal(result.isCollaboration, true);
        assert.equal(result.englishSubtitles, true);
        assert.equal(result.subtitleCheckFailed, false);
    });

    it('saves a link with an unknown subtitle status if Subchecker is unavailable', async (t) => {
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo';
        let requestCount = 0;
        let insertedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === artistsTable
                ? { where: () => ({ limit: async () => [{ id: 2, name: 'tripleS', genre: 'K-Pop' }] }) }
                : Promise.resolve([]),
        }));
        t.mock.method(globalThis, 'fetch', async () => {
            requestCount += 1;
            if (requestCount === 1) {
                return Response.json({ error: 'Subchecker unavailable.' }, { status: 502 });
            }
            return new Response(
                'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Channel name"}};',
            );
        });
        t.mock.method(db, 'insert', () => ({
            values: (values: {
                url: string;
                artistId: number;
                isCollaboration: boolean;
                title: string | null;
                channelName: string | null;
                englishSubtitles: boolean | null;
                subtitleCheckedAt: Date | null;
                subtitleCheckFailed: boolean;
            }) => {
                insertedValues = values;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [{
                            id: 8,
                            ...values,
                            createdAt: new Date('2026-01-01T00:00:00.000Z'),
                            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                        }],
                    }),
                };
            },
        }));

        const response = await app.request('/links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, artistId: 2 }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedValues?.title, 'Video title');
        assert.equal(insertedValues?.englishSubtitles, null);
        assert.equal(insertedValues?.subtitleCheckFailed, true);
        const result = await response.json();
        assert.equal(result.subtitleCheckFailed, true);
    });

    it('refreshes metadata for a saved link through Subchecker', async (t) => {
        const existingLink = {
            id: 8,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: null,
            channelName: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: true,
        };
        let updatedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [existingLink] }),
            }),
        }));
        t.mock.method(globalThis, 'fetch', async () => Response.json({
            title: 'Video title',
            channelName: 'Channel name',
            englishSubtitles: true,
        }));
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updatedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ ...existingLink, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/links/8/refresh', { method: 'POST' });

        assert.equal(response.status, 200);
        assert.deepEqual(updatedValues && {
            title: updatedValues.title,
            channelName: updatedValues.channelName,
            englishSubtitles: updatedValues.englishSubtitles,
            subtitleCheckFailed: updatedValues.subtitleCheckFailed,
        }, {
            title: 'Video title',
            channelName: 'Channel name',
            englishSubtitles: true,
            subtitleCheckFailed: false,
        });
        const subtitleCheckedAt = updatedValues?.subtitleCheckedAt;
        assert.ok(subtitleCheckedAt instanceof Date);
        const result = await response.json();
        assert.deepEqual(result, {
            title: 'Video title',
            channelName: 'Channel name',
            englishSubtitles: true,
            subtitleCheckedAt: subtitleCheckedAt.toISOString(),
            subtitleCheckFailed: false,
        });
    });

    it('keeps the saved snapshot when the Subchecker lookup route is unavailable', async (t) => {
        const existingLink = {
            id: 9,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: 'Saved video title',
            channelName: 'Saved channel name',
            englishSubtitles: true,
            subtitleCheckedAt: new Date('2026-01-01T00:00:00.000Z'),
            subtitleCheckFailed: false,
        };
        let updatedValues: Record<string, unknown> | undefined;
        let requestCount = 0;
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [existingLink] }),
            }),
        }));
        t.mock.method(globalThis, 'fetch', async () => {
            requestCount += 1;
            if (requestCount === 1) {
                return Response.json({ error: 'Not found' }, { status: 404 });
            }

            return new Response(
                'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Channel name"}};',
            );
        });
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updatedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ ...existingLink, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/links/9/refresh', { method: 'POST' });

        assert.equal(response.status, 200);
        assert.equal(updatedValues?.title, 'Video title');
        assert.equal(updatedValues?.channelName, 'Channel name');
        assert.equal(updatedValues?.englishSubtitles, true);
        assert.equal(updatedValues?.subtitleCheckedAt, existingLink.subtitleCheckedAt);
        assert.equal(updatedValues?.subtitleCheckFailed, true);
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
        t.mock.method(globalThis, 'fetch', async () => Response.json({
            title: 'Video title',
            channelName: 'Channel name',
            englishSubtitles: false,
        }));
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
