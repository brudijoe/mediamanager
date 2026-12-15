import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { DrizzleQueryError } from 'drizzle-orm';
import { db } from './db/index.js';
import { artistsTable, keywordsTable, videosTable, membersTable, youtubeChannelsTable } from './db/schema.js';
import app, { MAX_BODY_BYTES } from './app.js';
import { MAX_KEYWORDS_PER_ITEM, MAX_MEMBERS_PER_ITEM } from './videos.js';
import { MAX_KEYWORD_LENGTH } from './lib/keywords.js';
import { MAX_URL_LENGTH } from './lib/validation.js';
import { getYouTubeTimestampSeconds, getYouTubeVideoId } from './lib/youtube.js';
import { fetchYouTubeDataApiChannelName, fetchYouTubeDataApiVideoInfo } from './lib/youtube-data-api.js';
import { fetchYouTubeVideoInfo } from './lib/youtube-video-info.js';

// Sets or removes the YouTube Data API key for one test, so tests never depend
// on a key that happens to be exported in the developer's shell.
function setYouTubeApiKey(t: TestContext, value: string | undefined) {
    const previousApiKey = process.env.YOUTUBE_API_KEY;
    if (value === undefined) {
        delete process.env.YOUTUBE_API_KEY;
    } else {
        process.env.YOUTUBE_API_KEY = value;
    }
    t.after(() => {
        if (previousApiKey === undefined) {
            delete process.env.YOUTUBE_API_KEY;
        } else {
            process.env.YOUTUBE_API_KEY = previousApiKey;
        }
    });
}

// Drizzle wraps every failed query in a DrizzleQueryError and keeps the Postgres
// error (with its code, e.g. 23505) as the cause. Tests must throw the same shape.
function postgresError(code: string) {
    const cause = Object.assign(new Error(`Postgres error ${code}`), { code });
    return new DrizzleQueryError('query', [], cause);
}

describe('YouTube helpers', () => {
    it('fetches public video metadata through the YouTube Data API', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        let endpoint: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            endpoint = new URL(String(input));
            return Response.json({
                items: [{
                    snippet: {
                        title: 'Video title',
                        channelTitle: 'Example Channel',
                        channelId: 'UCExampleChannelId',
                        publishedAt: '2026-11-30T12:34:56Z',
                    },
                    contentDetails: { duration: 'PT26M33S' },
                }],
            });
        });

        assert.deepEqual(
            await fetchYouTubeDataApiVideoInfo('https://www.youtube.com/watch?v=wfaL-baiNUo'),
            {
                title: 'Video title',
                channelName: 'Example Channel',
                channelId: 'UCExampleChannelId',
                publishedAt: '2026-11-30',
                durationSeconds: 1593,
            },
        );
        assert.equal(endpoint?.origin, 'https://www.googleapis.com');
        assert.equal(endpoint?.pathname, '/youtube/v3/videos');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet,contentDetails');
        assert.equal(endpoint?.searchParams.get('id'), 'wfaL-baiNUo');
        assert.equal(endpoint?.searchParams.get('key'), 'test-api-key');
    });

    it('skips the YouTube Data API when no key is configured', async (t) => {
        setYouTubeApiKey(t, undefined);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('The API must not be called without a key.');
        });

        assert.equal(
            await fetchYouTubeDataApiVideoInfo('https://www.youtube.com/watch?v=wfaL-baiNUo'),
            null,
        );
    });

    it('fetches a channel name by YouTube handle through the Data API', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        let endpoint: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            endpoint = new URL(String(input));
            return Response.json({ items: [{ snippet: { title: 'tripleS official' } }] });
        });

        assert.equal(
            await fetchYouTubeDataApiChannelName('https://www.youtube.com/@triplescosmos/videos'),
            'tripleS official',
        );
        assert.equal(endpoint?.pathname, '/youtube/v3/channels');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet');
        assert.equal(endpoint?.searchParams.get('forHandle'), '@triplescosmos');
        assert.equal(endpoint?.searchParams.get('key'), 'test-api-key');
    });

    it('recognizes common YouTube video URLs', () => {
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://youtu.be/wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=F4hDOZJ3Q2s'), 'F4hDOZJ3Q2s');
        assert.equal(getYouTubeVideoId('https://example.com/video'), null);
    });

    it('extracts timestamps from YouTube URLs', () => {
        assert.equal(
            getYouTubeTimestampSeconds('https://www.youtube.com/watch?v=wfaL-baiNUo&t=2283s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtu.be/wfaL-baiNUo?t=38m3s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo#t=1h2m5s'),
            3725,
        );
        assert.equal(getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo&t=bad'), null);
    });

    it('extracts the publication date from YouTube player metadata', async (t) => {
        const player = {
            videoDetails: {
                title: 'Video title',
                author: 'Example Channel',
                channelId: 'UCExampleChannelId',
                lengthSeconds: '1593',
            },
            microformat: {
                playerMicroformatRenderer: {
                    publishDate: '2026-11-30',
                    uploadDate: '2026-11-29',
                },
            },
            captions: {
                playerCaptionsTracklistRenderer: {
                    captionTracks: [
                        { languageCode: 'en', vssId: '.en' },
                        { languageCode: 'en', vssId: 'a.en' },
                    ],
                },
            },
        };
        let request: RequestInit | undefined;
        t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
            request = init;
            return new Response(
                `ytInitialPlayerResponse = ${JSON.stringify(player)};`,
                { status: 200 },
            );
        });

        assert.deepEqual(
            await fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo'),
            {
                title: 'Video title',
                channelName: 'Example Channel',
                channelId: 'UCExampleChannelId',
                publishedAt: '2026-11-30',
                durationSeconds: 1593,
                englishSubtitles: true,
            },
        );
        assert.match(new Headers(request?.headers).get('user-agent') ?? '', /^Mozilla\/5\.0/);
    });

    it('does not count auto-generated English subtitles as available', async (t) => {
        const player = {
            captions: {
                playerCaptionsTracklistRenderer: {
                    captionTracks: [{ languageCode: 'en', vssId: 'a.en' }],
                },
            },
        };
        t.mock.method(globalThis, 'fetch', async () => new Response(
            `ytInitialPlayerResponse = ${JSON.stringify(player)};`,
            { status: 200 },
        ));

        assert.equal(
            (await fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo')).englishSubtitles,
            false,
        );
    });

    it('names the HTTP status when YouTube refuses the video page', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => new Response('Too Many Requests', { status: 429 }));

        await assert.rejects(
            fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo'),
            { message: 'Could not load the YouTube video (HTTP 429).' },
        );
    });
});

describe('backend routes', () => {
    it('uses YouTube Data API metadata and checks subtitles from the video page', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        const previousTopic = process.env.NTFY_TOPIC;
        const previousServer = process.env.NTFY_SERVER;
        process.env.NTFY_TOPIC = 'test-topic';
        process.env.NTFY_SERVER = 'https://ntfy.example';
        t.after(() => {
            if (previousTopic === undefined) {
                delete process.env.NTFY_TOPIC;
            } else {
                process.env.NTFY_TOPIC = previousTopic;
            }
            if (previousServer === undefined) {
                delete process.env.NTFY_SERVER;
            } else {
                process.env.NTFY_SERVER = previousServer;
            }
        });

        let apiCalled = false;
        let scraperCalled = false;
        let ntfyCalled = false;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const endpoint = new URL(String(input));
            if (endpoint.hostname === 'ntfy.example') {
                ntfyCalled = true;
                return new Response(null, { status: 200 });
            }
            if (endpoint.hostname === 'www.googleapis.com') {
                apiCalled = true;
                return Response.json({
                    items: [{
                        snippet: {
                            title: 'API video title',
                            channelTitle: 'API channel',
                            channelId: 'UCExampleChannelId',
                            publishedAt: '2026-11-30T12:34:56Z',
                        },
                        contentDetails: { duration: 'PT12M34S' },
                    }],
                });
            }
            scraperCalled = true;
            return new Response(
                `ytInitialPlayerResponse = ${JSON.stringify({
                    videoDetails: {
                        title: 'Page video title',
                        author: 'Page channel',
                        channelId: 'UCExampleChannelId',
                        lengthSeconds: '754',
                    },
                    captions: {
                        playerCaptionsTracklistRenderer: {
                            captionTracks: [{ languageCode: 'en', vssId: '.en' }],
                        },
                    },
                })};`,
            );
        });
        let insertedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => {
                insertedValues = values;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [{
                            id: 21,
                            ...values,
                            createdAt: new Date('2026-01-01T00:00:00.000Z'),
                            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                        }],
                    }),
                };
            },
        }));

        const response = await app.request('/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=wfaL-baiNUo' }),
        });

        assert.equal(response.status, 201);
        const result = await response.json();
        assert.equal(result.title, 'API video title');
        assert.equal(result.channelName, 'API channel');
        assert.equal(result.channelId, 'UCExampleChannelId');
        assert.equal(result.publishedAt, '2026-11-30');
        assert.equal(result.durationSeconds, 754);
        assert.equal(result.englishSubtitles, true);
        assert.equal(apiCalled, true);
        assert.equal(scraperCalled, true);
        // Subtitles found while adding are not announced, and the scheduled
        // check must not announce them later either.
        assert.equal(ntfyCalled, false);
        assert.ok(insertedValues?.subtitleNotifiedAt instanceof Date);
    });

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

    it('updates a member through the /members route from openapi.yaml', async (t) => {
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => ({
                where: () => ({
                    returning: async () => [{ id: 5, artistId: 1, ...values }],
                }),
            }),
        }));

        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'SooMin', status: 'former', aliases: ['수민'] }),
        });

        assert.equal(response.status, 200);
        const member = await response.json();
        assert.equal(member.id, 5);
        assert.equal(member.status, 'former');
    });

    it('no longer serves members below the artists route', async () => {
        const response = await app.request('/artists/members/5', { method: 'PATCH' });

        assert.equal(response.status, 404);
    });

    it('returns artists with their channels', async (t) => {
        const artists = [{
            id: 1,
            name: 'tripleS',
            type: 'group',
            gender: 'female',
            status: 'active',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        }];
        const channels = [{
            id: 2,
            artistId: 1,
            name: '@PandanimRS',
            url: 'https://www.youtube.com/@PandanimRS/videos',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        }];
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => ({
                orderBy: async () => table === artistsTable
                    ? artists
                    : table === youtubeChannelsTable
                        ? channels
                        : [],
            }),
        }));

        const response = await app.request('/artists');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            artists: [{
                ...artists[0],
                createdAt: artists[0].createdAt.toISOString(),
                updatedAt: artists[0].updatedAt.toISOString(),
                members: [],
                youtubeChannels: [{
                    ...channels[0],
                    createdAt: channels[0].createdAt.toISOString(),
                    updatedAt: channels[0].updatedAt.toISOString(),
                }],
            }],
        });
    });

    it('lists the other artists of a member who is linked to an idol', async (t) => {
        const createdAt = new Date('2026-01-01T00:00:00.000Z');
        const artist = (id: number, name: string, status: string) => ({
            id, name, type: 'group', gender: 'female', status, createdAt, updatedAt: createdAt,
        });
        const member = (id: number, artistId: number, name: string, status: string, idolId: number | null) => ({
            id, artistId, idolId, name, status, aliases: [], createdAt, updatedAt: createdAt,
        });
        const artists = [artist(1, 'IVE', 'active'), artist(2, 'IZ*ONE', 'disbanded')];
        const members = [
            member(10, 1, 'Wonyoung', 'active', 7),
            member(11, 2, 'Wonyoung', 'active', 7),
            member(12, 1, 'Gaeul', 'active', null),
        ];
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => ({
                orderBy: async () => {
                    if (table === artistsTable) {
                        return artists;
                    }
                    if (table === membersTable) {
                        return members;
                    }
                    return [];
                },
            }),
        }));

        const response = await app.request('/artists');

        assert.equal(response.status, 200);
        const result = await response.json();
        const ive = result.artists.find((item: { name: string }) => item.name === 'IVE');
        const wonyoung = ive.members.find((item: { id: number }) => item.id === 10);
        const gaeul = ive.members.find((item: { id: number }) => item.id === 12);
        assert.deepEqual(wonyoung.otherGroups, [{
            artistId: 2,
            artistName: 'IZ*ONE',
            artistStatus: 'disbanded',
            memberName: 'Wonyoung',
            memberStatus: 'active',
        }]);
        assert.deepEqual(gaeul.otherGroups, []);
    });

    it('creates an idol with a trimmed name', async (t) => {
        t.mock.method(db, 'insert', () => ({
            values: (values: { name: string }) => ({
                returning: async () => [{ id: 3, ...values }],
            }),
        }));

        const response = await app.request('/idols', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: '  Yena  ' }),
        });

        assert.equal(response.status, 201);
        assert.deepEqual(await response.json(), { id: 3, name: 'Yena' });
    });

    it('rejects an idol without a name', async () => {
        const response = await app.request('/idols', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: ' ' }),
        });

        assert.equal(response.status, 400);
    });

    it('links a member to an idol', async (t) => {
        let savedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ id: 5, artistId: 1, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Yena', aliases: [], idolId: 3 }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues?.idolId, 3);
    });

    it('keeps the idol link when a member update leaves out idolId', async (t) => {
        let savedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ id: 5, artistId: 1, idolId: 3, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Yena', aliases: [] }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues && 'idolId' in savedValues, false);
    });

    it('rejects an invalid idolId on a member', async () => {
        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Yena', aliases: [], idolId: 'abc' }),
        });

        assert.equal(response.status, 400);
    });

    it('answers 400 when the idol of a member does not exist', async (t) => {
        t.mock.method(db, 'update', () => ({
            set: () => ({
                where: () => ({
                    returning: async () => {
                        throw postgresError('23503');
                    },
                }),
            }),
        }));

        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Yena', aliases: [], idolId: 999 }),
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Idol not found.' });
    });

    it('answers 409 when a member is renamed to a name the artist already has', async (t) => {
        t.mock.method(db, 'update', () => ({
            set: () => ({
                where: () => ({
                    returning: async () => {
                        throw postgresError('23505');
                    },
                }),
            }),
        }));

        const response = await app.request('/members/5', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Yena', aliases: [] }),
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'This artist already has a member with this name.' });
    });

    it('answers 409 when an artist is renamed to a name that already exists', async (t) => {
        t.mock.method(db, 'update', () => ({
            set: () => ({
                where: () => ({
                    returning: async () => {
                        throw postgresError('23505');
                    },
                }),
            }),
        }));

        const response = await app.request('/artists/1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'IVE' }),
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'An artist with this name already exists.' });
    });

    it('answers 409 when a YouTube channel is added twice', async (t) => {
        setYouTubeApiKey(t, undefined);
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: () => ({
                returning: async () => {
                    throw postgresError('23505');
                },
            }),
        }));

        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://www.youtube.com/@IVEstarship' }),
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
            error: 'This YouTube channel has already been added to this artist.',
        });
    });

    it('leaves other database errors to the shared 503 handler', async (t) => {
        t.mock.method(console, 'error', () => {});
        t.mock.method(db, 'update', () => ({
            set: () => ({
                where: () => ({
                    returning: async () => {
                        throw postgresError('57P01');
                    },
                }),
            }),
        }));

        const response = await app.request('/artists/1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'IVE' }),
        });

        assert.equal(response.status, 503);
    });

    it('adds a YouTube channel and normalizes its videos URL', async (t) => {
        // Without a key the name comes from the URL, so no network request is made.
        setYouTubeApiKey(t, undefined);
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => ({
                returning: async () => [{
                    id: 2,
                    ...values,
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                }],
            }),
        }));

        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: '@PandanimRS',
                url: 'https://www.youtube.com/@PandanimRS',
            }),
        });

        assert.equal(response.status, 201);
        const channel = await response.json();
        assert.equal(channel.url, 'https://www.youtube.com/@PandanimRS/videos');
        assert.equal(channel.artistId, 1);
    });

    it('deletes a YouTube channel through the mounted artists route', async (t) => {
        t.mock.method(db, 'delete', () => ({
            where: () => ({
                returning: async () => [{ id: 8 }],
            }),
        }));

        const response = await app.request('/artists/youtube-channels/8', { method: 'DELETE' });

        assert.equal(response.status, 204);
    });

    it('retrieves the YouTube channel name when only a URL is provided', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const endpoint = new URL(String(input));
            assert.equal(endpoint.hostname, 'www.googleapis.com');
            assert.equal(endpoint.searchParams.get('forHandle'), '@triplescosmos');
            return Response.json({ items: [{ snippet: { title: 'tripleS official' } }] });
        });
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => ({
                returning: async () => [{
                    id: 2,
                    ...values,
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                }],
            }),
        }));

        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://www.youtube.com/@triplescosmos/videos' }),
        });

        assert.equal(response.status, 201);
        const channel = await response.json();
        assert.equal(channel.name, 'tripleS official');
        assert.equal(channel.url, 'https://www.youtube.com/@triplescosmos/videos');
    });

    it('adds a YouTube channel using its URL identifier when the Data API fails', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));
        t.mock.method(console, 'error', () => {});
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => ({
                returning: async () => [{
                    id: 2,
                    ...values,
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                }],
            }),
        }));

        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://www.youtube.com/@triplescosmos' }),
        });

        assert.equal(response.status, 201);
        const channel = await response.json();
        assert.equal(channel.name, '@triplescosmos');
        assert.equal(channel.url, 'https://www.youtube.com/@triplescosmos/videos');
    });

    it('uses the URL identifier instead of a provided YouTube channel name', async (t) => {
        setYouTubeApiKey(t, undefined);
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [{ id: 1 }] }),
            }),
        }));
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => ({
                returning: async () => [{
                    id: 2,
                    ...values,
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                }],
            }),
        }));

        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: '13년 차 신인 김채연 KimChaeYeon',
                url: 'https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0',
            }),
        });

        assert.equal(response.status, 201);
        const channel = await response.json();
        assert.equal(channel.name, '@13년차신인김채연');
        assert.equal(
            channel.url,
            'https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0/videos',
        );
    });

    it('rejects non-YouTube URLs for artist channels', async () => {
        const response = await app.request('/artists/1/youtube-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'External', url: 'https://example.com/@channel' }),
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), {
            error: 'Please provide a valid YouTube channel URL.',
        });
    });

    it('creates an artist with a trimmed name', async (t) => {
        t.mock.method(db, 'insert', () => ({
            values: (values: { name: string }) => ({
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
            body: JSON.stringify({ name: ' tripleS ' }),
        });

        assert.equal(response.status, 201);
        const artist = await response.json();
        assert.equal(artist.name, 'tripleS');
    });

    it('saves the type of an artist', async (t) => {
        let savedValues: Record<string, unknown> = {};
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return { where: () => ({ returning: async () => [{ id: 7, ...values }] }) };
            },
        }));

        const response = await app.request('/artists/7', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'QWER', type: 'band' }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues.type, 'band');
    });

    it('rejects an unknown artist type', async (t) => {
        t.mock.method(db, 'update', () => {
            throw new Error('An invalid artist must not be saved');
        });

        const response = await app.request('/artists/7', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'QWER', type: 'orchestra' }),
        });

        assert.equal(response.status, 400);
    });

    it('saves the gender of an artist', async (t) => {
        let savedValues: Record<string, unknown> = {};
        t.mock.method(db, 'insert', () => ({
            values: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [{ id: 1, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/artists', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'tripleS', gender: 'female' }),
        });

        assert.equal(response.status, 201);
        assert.equal(savedValues.gender, 'female');
    });

    it('rejects an unknown artist gender', async (t) => {
        t.mock.method(db, 'insert', () => {
            throw new Error('An invalid artist must not be inserted');
        });

        const response = await app.request('/artists', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'tripleS', gender: 'group' }),
        });

        assert.equal(response.status, 400);
    });

    it('updates the status of an artist to disbanded', async (t) => {
        let savedValues: Record<string, unknown> = {};
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ id: 4, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/artists/4', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'IZ*ONE', status: 'disbanded' }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues.status, 'disbanded');
        const artist = await response.json();
        assert.equal(artist.status, 'disbanded');
    });

    it('saves the debut date of an artist', async (t) => {
        let savedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ id: 1, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/artists/1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'ARTMS', debutDate: '2024-05-31' }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues?.debutDate, '2024-05-31');
    });

    it('keeps the debut date when an artist update leaves it out', async (t) => {
        let savedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                savedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ id: 1, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/artists/1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'ARTMS' }),
        });

        assert.equal(response.status, 200);
        assert.equal(savedValues && 'debutDate' in savedValues, false);
    });

    it('rejects an invalid debut date', async () => {
        const response = await app.request('/artists/1', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'ARTMS', debutDate: '2024-02-30' }),
        });

        assert.equal(response.status, 400);
    });

    it('rejects an unknown artist status', async () => {
        const response = await app.request('/artists/4', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'IZ*ONE', status: 'hiatus' }),
        });

        assert.equal(response.status, 400);
    });

    // Artists and members are only edited, never deleted: videos, albums, and members depend on them.
    it('does not allow deleting artists or members', async (t) => {
        t.mock.method(db, 'delete', () => {
            throw new Error('Artists and members must not be deleted');
        });

        assert.equal((await app.request('/artists/1', { method: 'DELETE' })).status, 404);
        assert.equal((await app.request('/members/5', { method: 'DELETE' })).status, 404);
    });

    it('returns operational status when the database responds', async (t) => {
        t.mock.method(db, 'execute', async () => undefined);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('Health checks must not depend on external services.');
        });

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
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('Health checks must not depend on external services.');
        });

        const response = await app.request('/health');

        assert.equal(response.status, 503);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'error' });
    });

    it('returns saved videos with a derived thumbnail URL', async (t) => {
        const videos = [{
            id: 1,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo&t=2283s',
            artistId: 2,
            title: null,
            description: null,
            channelName: null,
            publishedAt: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            rating: null,
            status: 'watching',
            isCollaboration: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        }];
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === videosTable
                ? { orderBy: async () => videos }
                : Promise.resolve([{ id: 2, name: 'tripleS', type: 'group' }]),
        }));

        const response = await app.request('/videos');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            videos: [{
                ...videos[0],
                positionSeconds: 2283,
                durationSeconds: null,
                refreshRemainingMs: 0,
                subtitleCheckedAt: null,
                artistName: 'tripleS',
                members: [],
                highlights: [],
                thumbnailUrl: 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg',
            }],
        });
    });

    it('returns all saved videos, not only the first 100', async (t) => {
        const videos = Array.from({ length: 101 }, (_, index) => ({
            id: index + 1,
            url: `https://www.youtube.com/watch?v=video${index + 1}`,
            artistId: null,
            title: null,
            description: null,
            channelName: null,
            publishedAt: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            rating: null,
            status: 'to-watch',
            isCollaboration: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        }));
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => table === videosTable
                ? { orderBy: async () => videos }
                : Promise.resolve([]),
        }));

        const response = await app.request('/videos');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.videos.length, 101);
    });

    it('creates a video after trimming and validating its URL', async (t) => {
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo&t=2283s';
        let insertedUrl: unknown;
        // Only the video page is used without a key.
        setYouTubeApiKey(t, undefined);
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            const endpoint = new URL(String(input));
            assert.equal(endpoint.hostname, 'www.youtube.com');
            return new Response(`ytInitialPlayerResponse = ${JSON.stringify({
                videoDetails: {
                    title: 'Video title',
                    author: 'Channel name',
                    channelId: 'UCExampleChannelId',
                    lengthSeconds: '1593',
                },
                microformat: { playerMicroformatRenderer: { publishDate: '2026-11-30' } },
                captions: {
                    playerCaptionsTracklistRenderer: {
                        captionTracks: [{ languageCode: 'en', vssId: '.en' }],
                    },
                },
            })};`);
        });
        const savedVideo = {
            id: 7,
            url,
            artistId: null,
            isCollaboration: false,
            title: 'Video title',
            description: null,
            channelName: 'Channel name',
            publishedAt: '2026-11-30',
            englishSubtitles: true,
            rating: null,
            status: 'to-watch',
            subtitleCheckedAt: new Date('2026-01-01T00:00:00.000Z'),
            subtitleCheckFailed: false,
            positionSeconds: 2283,
            durationSeconds: 1593,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        };
        t.mock.method(db, 'insert', () => ({
            values: (values: {
                url: string;
                artistId: number | null;
                isCollaboration: boolean;
                description: string | null;
                publishedAt: string | null;
                positionSeconds: number | null;
                durationSeconds: number | null;
                status: string;
            }) => {
                insertedUrl = values.url;
                return {
                    onConflictDoNothing: () => ({
                        returning: async () => [{
                            ...savedVideo,
                            artistId: values.artistId,
                            isCollaboration: values.isCollaboration,
                            positionSeconds: values.positionSeconds,
                            durationSeconds: values.durationSeconds,
                            status: values.status,
                        }],
                    }),
                };
            },
        }));

        const response = await app.request('/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url: `  ${url}  `,
            }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedUrl, url);
        const result = await response.json();
        assert.equal(result.thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
        assert.equal(result.channelName, 'Channel name');
        assert.equal(result.publishedAt, '2026-11-30');
        assert.equal(result.description, null);
        assert.equal(result.artistName, null);
        assert.equal(result.artistId, null);
        assert.equal(result.isCollaboration, false);
        assert.equal(result.englishSubtitles, true);
        assert.equal(result.subtitleCheckFailed, false);
        assert.equal(result.positionSeconds, 2283);
        assert.equal(result.durationSeconds, 1593);
        assert.equal(result.status, 'watching');
    });

    it('saves available metadata with an unknown subtitle status if the video page cannot be fetched', async (t) => {
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo';
        setYouTubeApiKey(t, 'test-api-key');
        let insertedValues: Record<string, unknown> | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            if (new URL(String(input)).hostname === 'www.googleapis.com') {
                return Response.json({
                    items: [{
                        snippet: {
                            title: 'Video title',
                            channelTitle: 'Channel name',
                            publishedAt: '2026-11-30T12:34:56Z',
                        },
                        contentDetails: { duration: 'PT12M34S' },
                    }],
                });
            }
            throw new Error('YouTube video page unavailable.');
        });
        t.mock.method(db, 'insert', () => ({
            values: (values: {
                url: string;
                artistId: number;
                isCollaboration: boolean;
                description: string | null;
                publishedAt: string | null;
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

        const response = await app.request('/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedValues?.title, 'Video title');
        assert.equal(insertedValues?.publishedAt, '2026-11-30');
        assert.equal(insertedValues?.englishSubtitles, null);
        assert.equal(insertedValues?.subtitleCheckFailed, true);
        assert.equal(insertedValues?.durationSeconds, 754);
        const result = await response.json();
        assert.equal(result.subtitleCheckFailed, true);
    });

    it('refreshes metadata and subtitle status from the YouTube video page', async (t) => {
        const existingVideo = {
            id: 8,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: null,
            channelName: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: true,
        };
        let updatedValues: Record<string, unknown> | undefined;
        // Only the video page is used without a key.
        setYouTubeApiKey(t, undefined);
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [existingVideo] }),
            }),
        }));
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            assert.equal(new URL(String(input)).hostname, 'www.youtube.com');
            return new Response(
                'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Channel name","channelId":"UCExampleChannelId","lengthSeconds":"1593"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"languageCode":"en","vssId":".en"}]}}};',
            );
        });
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updatedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ ...existingVideo, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/videos/8/refresh', { method: 'POST' });

        assert.equal(response.status, 200);
        assert.deepEqual(updatedValues && {
            title: updatedValues.title,
            channelName: updatedValues.channelName,
            channelId: updatedValues.channelId,
            durationSeconds: updatedValues.durationSeconds,
            englishSubtitles: updatedValues.englishSubtitles,
            subtitleCheckFailed: updatedValues.subtitleCheckFailed,
        }, {
            title: 'Video title',
            channelName: 'Channel name',
            channelId: 'UCExampleChannelId',
            durationSeconds: 1593,
            englishSubtitles: true,
            subtitleCheckFailed: false,
        });
        const subtitleCheckedAt = updatedValues?.subtitleCheckedAt;
        assert.ok(subtitleCheckedAt instanceof Date);
        // Found during a manual refresh, so the scheduled check must not send ntfy later.
        assert.ok(updatedValues?.subtitleNotifiedAt instanceof Date);
        const result = await response.json();
        assert.deepEqual(result, {
            title: 'Video title',
            channelName: 'Channel name',
            channelId: 'UCExampleChannelId',
            publishedAt: null,
            durationSeconds: 1593,
            englishSubtitles: true,
            subtitleCheckedAt: subtitleCheckedAt.toISOString(),
            subtitleCheckFailed: false,
        });
    });

    it('does not call metadata providers while a video refresh cooldown is active', async (t) => {
        const existingVideo = {
            id: 8,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            refreshAvailableAt: new Date(Date.now() + 5 * 60 * 1000),
        };
        t.mock.method(db, 'update', () => ({
            set: () => ({ where: () => ({ returning: async () => [] }) }),
        }));
        t.mock.method(db, 'select', () => ({
            from: () => ({ where: () => ({ limit: async () => [existingVideo] }) }),
        }));
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('Providers must not be called during the cooldown.');
        });

        const response = await app.request('/videos/8/refresh', { method: 'POST' });

        assert.equal(response.status, 429);
        assert.equal(response.headers.get('Retry-After'), '300');
        const body = await response.json();
        assert.equal(body.error, 'Refresh cooldown active.');
        assert.ok(body.refreshRemainingMs > 0);
    });

    it('keeps the saved subtitle snapshot when YouTube cannot be reached', async (t) => {
        const existingVideo = {
            id: 9,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: 'Saved video title',
            channelName: 'Saved channel name',
            englishSubtitles: true,
            subtitleCheckedAt: new Date('2026-01-01T00:00:00.000Z'),
            subtitleCheckFailed: false,
        };
        let updatedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [existingVideo] }),
            }),
        }));
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube video page unavailable.');
        });
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updatedValues = values;
                return {
                    where: () => ({
                        returning: async () => [{ ...existingVideo, ...values }],
                    }),
                };
            },
        }));

        const response = await app.request('/videos/9/refresh', { method: 'POST' });

        assert.equal(response.status, 200);
        assert.equal(updatedValues?.title, 'Saved video title');
        assert.equal(updatedValues?.channelName, 'Saved channel name');
        assert.equal(updatedValues?.englishSubtitles, true);
        assert.equal(updatedValues?.subtitleCheckedAt, existingVideo.subtitleCheckedAt);
        assert.equal(updatedValues?.subtitleCheckFailed, true);
    });

    it('updates video details and requires watched fields', async (t) => {
        const details = {
            description: 'Funny moment',
            publishedAt: '2026-11-30',
            rating: 9,
            status: 'watched',
            artistId: 1,
            isCollaboration: false,
            memberIds: [1],
            keywords: ['funny', 'flirting'],
            positionSeconds: 2283,
        };
        let updatedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'select', () => ({
            from: (table: unknown) => ({
                where: () => {
                    if (table === artistsTable) {
                        return { limit: async () => [{ id: 1, name: 'tripleS', type: 'group' }] };
                    }
                    if (table === membersTable) {
                        return Promise.resolve([{ id: 1, artistId: 1, name: 'SooMin' }]);
                    }
                    if (table === keywordsTable) {
                        return Promise.resolve([{ name: 'funny' }, { name: 'flirting' }]);
                    }
                    return Promise.resolve([]);
                },
            }),
        }));
        t.mock.method(db, 'transaction', async (callback: (transaction: {
            update: () => { set: (values: Record<string, unknown>) => { where: () => { returning: () => Promise<unknown[]> } } };
            delete: () => { where: () => Promise<void> };
            insert: () => { values: () => Promise<void> };
        }) => Promise<unknown>) => callback({
            update: () => ({
                set: (values) => {
                    updatedValues = values;
                    return { where: () => ({ returning: async () => [{ id: 8, ...values }] }) };
                },
            }),
            delete: () => ({ where: async () => undefined }),
            insert: () => ({ values: async () => undefined }),
        }));

        const response = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(details),
        });

        assert.equal(response.status, 200);
        assert.deepEqual(updatedValues, {
            description: details.description,
            publishedAt: details.publishedAt,
            rating: details.rating,
            status: details.status,
            artistId: details.artistId,
            isCollaboration: details.isCollaboration,
            keywords: details.keywords,
            positionSeconds: details.positionSeconds,
        });
        assert.deepEqual(await response.json(), details);

        const invalidPositionResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, positionSeconds: -1 }),
        });
        assert.equal(invalidPositionResponse.status, 400);

        const invalidResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, rating: null }),
        });
        assert.equal(invalidResponse.status, 400);
        assert.deepEqual(await invalidResponse.json(), {
            error: 'A rating is required when a video is marked as watched.',
        });

        const invalidKeywordResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, keywords: ['unknown'] }),
        });
        assert.equal(invalidKeywordResponse.status, 400);
        assert.deepEqual(await invalidKeywordResponse.json(), { error: 'Unknown keywords: unknown.' });

        const missingArtistResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, artistId: null }),
        });
        assert.equal(missingArtistResponse.status, 400);
        assert.deepEqual(await missingArtistResponse.json(), {
            error: 'An artist is required when a video is marked as watched.',
        });

        const missingDescriptionResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, description: '  ' }),
        });
        assert.equal(missingDescriptionResponse.status, 400);
        assert.deepEqual(await missingDescriptionResponse.json(), {
            error: 'A description is required when a video is marked as watched.',
        });

        const missingMembersResponse = await app.request('/videos/8', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...details, memberIds: [] }),
        });
        assert.equal(missingMembersResponse.status, 400);
        assert.deepEqual(await missingMembersResponse.json(), {
            error: 'Select at least one member when a video is marked as watched.',
        });
    });

    it('rejects invalid URLs without inserting a video', async (t) => {
        t.mock.method(db, 'insert', () => {
            throw new Error('An invalid URL should not be inserted');
        });

        const response = await app.request('/videos', {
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
        // Metadata does not matter here; the video is still saved without it.
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube unavailable.');
        });
        t.mock.method(db, 'insert', () => ({
            values: () => ({
                onConflictDoNothing: () => ({ returning: async () => [] }),
            }),
        }));

        const response = await app.request('/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://youtu.be/wfaL-baiNUo' }),
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
            error: 'This video has already been added.',
        });
    });

    it('deletes a video and returns no content', async (t) => {
        t.mock.method(db, 'delete', () => ({ where: async () => undefined }));

        const response = await app.request('/videos/123', { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.equal(await response.text(), '');
    });
});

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
        status: 'to-watch',
        artistId: null,
        isCollaboration: false,
        memberIds: [],
        keywords: [],
    };

    const validHighlight = {
        description: 'A highlight',
        positionSeconds: 30,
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
