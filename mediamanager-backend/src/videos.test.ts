import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import app from './app.js';
import {
    artistsTable,
    keywordsTable,
    membersTable,
    videoGroupsTable,
    videoHighlightsTable,
    videoMembersTable,
    videoRewatchesTable,
    videosTable,
    youtubeChannelsTable,
} from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

beforeEach(resetTestDatabase);

const VIDEO_URL = 'https://www.youtube.com/watch?v=wfaL-baiNUo';

// Sets or removes an environment variable for one test, so tests never depend
// on a value that happens to be exported in the developer's shell.
function setEnv(t: TestContext, name: string, value: string | undefined) {
    const previousValue = process.env[name];
    if (value === undefined) {
        delete process.env[name];
    } else {
        process.env[name] = value;
    }
    t.after(() => {
        if (previousValue === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = previousValue;
        }
    });
}

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

// The part of a YouTube watch page that the backend reads.
function watchPage(videoDetails: Record<string, string>, extra: Record<string, unknown> = {}) {
    return new Response(`ytInitialPlayerResponse = ${JSON.stringify({
        videoDetails,
        captions: {
            playerCaptionsTracklistRenderer: {
                captionTracks: [{ languageCode: 'en', vssId: '.en' }],
            },
        },
        ...extra,
    })};`);
}

async function addVideo(values: Partial<typeof videosTable.$inferInsert> = {}) {
    const [video] = await testDb.insert(videosTable).values({ url: VIDEO_URL, ...values }).returning();
    return video;
}

async function findVideo(id: number) {
    const [video] = await testDb.select().from(videosTable).where(eq(videosTable.id, id));
    return video;
}

async function savedMemberIds(videoId: number) {
    const rows = await testDb.select().from(videoMembersTable).where(eq(videoMembersTable.videoId, videoId));
    return rows.map((row) => row.memberId).sort();
}

describe('listing videos', () => {
    it('returns saved videos with artist, members and a derived thumbnail URL', async () => {
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
        const [member] = await testDb.insert(membersTable).values({ artistId: artist.id, name: 'SooMin' }).returning();
        const video = await addVideo({ url: `${VIDEO_URL}&t=2283s`, artistId: artist.id, status: 'watching' });
        await testDb.insert(videoMembersTable).values({ videoId: video.id, memberId: member.id });

        const response = await app.request('/videos');

        assert.equal(response.status, 200);
        const { videos } = await response.json();
        assert.equal(videos.length, 1);
        assert.equal(videos[0].artistName, 'tripleS');
        // Without a saved position, the timestamp in the URL is used.
        assert.equal(videos[0].positionSeconds, 2283);
        assert.equal(videos[0].thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
        assert.equal(videos[0].refreshRemainingMs, 0);
        assert.deepEqual(videos[0].members, [
            { id: member.id, name: 'SooMin', status: 'active', aliases: [], artistName: 'tripleS' },
        ]);
        assert.deepEqual(videos[0].highlights, []);
        // Internal fields stay in the backend.
        assert.equal('subtitleNotifiedAt' in videos[0], false);
        assert.equal('refreshAvailableAt' in videos[0], false);
    });

    it('returns all saved videos, not only the first 100', async () => {
        await testDb.insert(videosTable).values(
            Array.from({ length: 101 }, (_, index) => ({ url: `https://www.youtube.com/watch?v=video${index + 1}` })),
        );

        const response = await app.request('/videos');

        const { videos } = await response.json();
        assert.equal(videos.length, 101);
    });
});

describe('the saved channel that uploaded a video', () => {
    async function addArtistWithChannels(name: string, channels: Array<{ type?: string; youtubeChannelId: string | null }>) {
        const [artist] = await testDb.insert(artistsTable).values({ name }).returning();
        const saved = await testDb.insert(youtubeChannelsTable).values(channels.map((channel, index) => (
            { artistId: artist.id, name: 'Same name', url: `https://www.youtube.com/@${artist.id}-${index}/videos`, ...channel }
        ))).returning();
        return { artist, channelIds: saved.map((channel) => channel.id) };
    }

    async function artistChannelIdOf(videoId: number) {
        const { videos } = await (await app.request('/videos')).json();
        return videos.find((video: { id: number }) => video.id === videoId).artistChannelId;
    }

    it('is found by the YouTube id, not by the name', async () => {
        await addArtistWithChannels('aespa', [{ youtubeChannelId: 'UCaespa' }, { youtubeChannelId: null }]);
        const { channelIds } = await addArtistWithChannels('tripleS', [{ youtubeChannelId: 'UCtriples' }]);
        const video = await addVideo({ channelId: 'UCtriples', channelName: 'A new name' });
        const other = await addVideo({ url: 'https://www.youtube.com/watch?v=other', channelId: 'UCother', channelName: 'Same name' });
        const unknown = await addVideo({ url: 'https://www.youtube.com/watch?v=unknown', channelId: null });

        assert.equal(await artistChannelIdOf(video.id), channelIds[0]);
        assert.equal(await artistChannelIdOf(other.id), null);
        assert.equal(await artistChannelIdOf(unknown.id), null);
    });

    it("prefers the one of the video's artist and does not guess between others", async () => {
        const loona = await addArtistWithChannels('LOONA', [{ type: 'member', youtubeChannelId: 'UChyunjin' }]);
        await addArtistWithChannels('Loossemble', [{ type: 'member', youtubeChannelId: 'UChyunjin' }]);
        const own = await addVideo({ channelId: 'UChyunjin', artistId: loona.artist.id });
        const open = await addVideo({ url: 'https://www.youtube.com/watch?v=open', channelId: 'UChyunjin', artistId: null });

        assert.equal(await artistChannelIdOf(own.id), loona.channelIds[0]);
        assert.equal(await artistChannelIdOf(open.id), null);
    });

    it('is the one on YouTube when the artist saved it for YouTube Music, too', async () => {
        const { channelIds } = await addArtistWithChannels('Effie', [
            { type: 'music', youtubeChannelId: 'UCeffie' },
            { type: 'official', youtubeChannelId: 'UCeffie' },
        ]);
        const video = await addVideo({ channelId: 'UCeffie' });

        assert.equal(await artistChannelIdOf(video.id), channelIds[1]);
    });

    async function artistNamesOf(videoId: number) {
        const { videos } = await (await app.request('/videos')).json();
        const { artists } = videos.find((video: { id: number }) => video.id === videoId);
        return artists.map((artist: { name: string }) => artist.name);
    }

    it('says whose video it is until an artist is saved with it', async () => {
        const loona = await addArtistWithChannels('LOONA', [{ type: 'member', youtubeChannelId: 'UChyunjin' }]);
        await addArtistWithChannels('Loossemble', [{ type: 'member', youtubeChannelId: 'UChyunjin' }]);
        // Saved twice for one artist, who is still named once.
        await addArtistWithChannels('Effie', [{ type: 'music', youtubeChannelId: 'UCeffie' }, { youtubeChannelId: 'UCeffie' }]);
        const shared = await addVideo({ channelId: 'UChyunjin' });
        const own = await addVideo({ url: 'https://www.youtube.com/watch?v=own', channelId: 'UChyunjin', artistId: loona.artist.id });
        const twice = await addVideo({ url: 'https://www.youtube.com/watch?v=twice', channelId: 'UCeffie' });
        const unknown = await addVideo({ url: 'https://www.youtube.com/watch?v=unknown', channelId: 'UCother' });

        assert.deepEqual(await artistNamesOf(shared.id), ['LOONA', 'Loossemble']);
        assert.deepEqual(await artistNamesOf(own.id), ['LOONA']);
        assert.deepEqual(await artistNamesOf(twice.id), ['Effie']);
        assert.deepEqual(await artistNamesOf(unknown.id), []);
    });
});

describe('finding a video by its YouTube id', () => {
    it('finds a video saved as a short link with a time', async () => {
        await addVideo({ url: 'https://www.youtube.com/watch?v=otherVideo1' });
        const video = await addVideo({ url: 'https://youtu.be/hOavoHSG7qc?t=565', status: 'watching' });

        const response = await app.request('/videos/youtube/hOavoHSG7qc');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.id, video.id);
        assert.equal(body.status, 'watching');
        assert.deepEqual(body.highlights, []);
    });

    it('answers 404 when no saved video has the id', async () => {
        await addVideo({ url: 'https://www.youtube.com/watch?v=otherVideo1' });

        const response = await app.request('/videos/youtube/hOavoHSG7qc');

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Video not found.' });
    });
});

describe('adding a video', () => {
    it('uses YouTube Data API metadata and checks subtitles from the video page', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', 'test-api-key');
        setEnv(t, 'NTFY_TOPIC', 'test-topic');
        setEnv(t, 'NTFY_SERVER', 'https://ntfy.example');
        let apiCalled = false;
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
            return watchPage({
                title: 'Page video title',
                author: 'Page channel',
                channelId: 'UCExampleChannelId',
                lengthSeconds: '754',
            });
        });

        const response = await jsonRequest('/videos', 'POST', { url: VIDEO_URL });

        assert.equal(response.status, 201);
        assert.equal(apiCalled, true);
        const video = await findVideo((await response.json()).id);
        assert.equal(video.title, 'API video title');
        assert.equal(video.channelName, 'API channel');
        assert.equal(video.channelId, 'UCExampleChannelId');
        assert.equal(video.publishedAt, '2026-11-30');
        assert.equal(video.durationSeconds, 754);
        assert.equal(video.englishSubtitles, true);
        // Subtitles found while adding are not announced, and the scheduled
        // check must not announce them later either.
        assert.equal(ntfyCalled, false);
        assert.ok(video.subtitleNotifiedAt instanceof Date);
    });

    it('tells which videos need subtitles from the language of their title', async () => {
        await addVideo({ url: 'https://www.youtube.com/watch?v=koreanVid01', title: '트리플에스 비하인드' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=movieVideo1', title: 'A Town Called Panic (Full Movie)' });

        const response = await app.request('/videos');

        const { videos } = await response.json();
        const subtitlesNeeded = Object.fromEntries(
            videos.map((video: { title: string; subtitlesNeeded: boolean }) => [video.title, video.subtitlesNeeded]),
        );
        assert.deepEqual(subtitlesNeeded, {
            '트리플에스 비하인드': true,
            'A Town Called Panic (Full Movie)': false,
        });
    });

    it('trims the URL and starts watching at its timestamp', async (t) => {
        const url = `${VIDEO_URL}&t=2283s`;
        // Only the video page is used without a key.
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            assert.equal(new URL(String(input)).hostname, 'www.youtube.com');
            return watchPage(
                { title: 'Video title', author: 'Channel name', channelId: 'UCExampleChannelId', lengthSeconds: '1593' },
                { microformat: { playerMicroformatRenderer: { publishDate: '2026-11-30' } } },
            );
        });

        const response = await jsonRequest('/videos', 'POST', { url: `  ${url}  ` });

        assert.equal(response.status, 201);
        const result = await response.json();
        assert.equal(result.thumbnailUrl, 'https://i.ytimg.com/vi/wfaL-baiNUo/hqdefault.jpg');
        assert.equal(result.artistName, null);
        assert.equal(result.status, 'watching');

        const video = await findVideo(result.id);
        assert.equal(video.url, url);
        assert.equal(video.status, 'watching');
        assert.equal(video.positionSeconds, 2283);
        assert.equal(video.durationSeconds, 1593);
        assert.equal(video.channelName, 'Channel name');
        assert.equal(video.publishedAt, '2026-11-30');
        assert.equal(video.englishSubtitles, true);
        assert.equal(video.subtitleCheckFailed, false);
    });

    it('saves a video with the chosen status, but only an open one', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(globalThis, 'fetch', async () => watchPage({ title: 'Video title' }));

        const response = await jsonRequest('/videos', 'POST', { url: VIDEO_URL, status: 'watching' });

        assert.equal(response.status, 201);
        assert.equal((await response.json()).status, 'watching');
        // A watched video needs an artist and a description, which only the details have.
        const rejected = await jsonRequest('/videos', 'POST', { url: 'https://youtu.be/hOavoHSG7qc', status: 'watched' });
        assert.equal(rejected.status, 400);
    });

    it('saves available metadata with an unknown subtitle status if the video page cannot be fetched', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', 'test-api-key');
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            if (new URL(String(input)).hostname === 'www.googleapis.com') {
                return Response.json({
                    items: [{
                        snippet: { title: 'Video title', channelTitle: 'Channel name', publishedAt: '2026-11-30T12:34:56Z' },
                        contentDetails: { duration: 'PT12M34S' },
                    }],
                });
            }
            throw new Error('YouTube video page unavailable.');
        });

        const response = await jsonRequest('/videos', 'POST', { url: VIDEO_URL });

        assert.equal(response.status, 201);
        const video = await findVideo((await response.json()).id);
        assert.equal(video.title, 'Video title');
        assert.equal(video.durationSeconds, 754);
        assert.equal(video.englishSubtitles, null);
        assert.equal(video.subtitleCheckFailed, true);
    });

    it('saves the video even when YouTube cannot be reached at all', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube unavailable.');
        });

        const response = await jsonRequest('/videos', 'POST', { url: VIDEO_URL });

        assert.equal(response.status, 201);
        const video = await findVideo((await response.json()).id);
        assert.equal(video.title, null);
        assert.equal(video.status, 'to-watch');
        assert.equal(video.subtitleCheckFailed, true);
    });

    it('rejects invalid URLs without saving a video', async () => {
        const response = await jsonRequest('/videos', 'POST', { url: 'https://example.com/video' });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Please provide a valid YouTube video URL.' });
        assert.deepEqual(await testDb.select().from(videosTable), []);
    });

    it('rejects a URL that was already added', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube unavailable.');
        });
        const saved = await addVideo({ title: 'Saved title' });

        const response = await jsonRequest('/videos', 'POST', { url: VIDEO_URL });

        assert.equal(response.status, 409);
        // The id lets the app link to the saved video.
        assert.deepEqual(await response.json(), { error: 'This video has already been added.', videoId: saved.id });
        const videos = await testDb.select().from(videosTable);
        assert.equal(videos.length, 1);
        assert.equal(videos[0].title, 'Saved title');
    });

    it('recognizes the same video behind another kind of link, without asking YouTube', async (t) => {
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube must not be asked for a duplicate.');
        });
        const saved = await addVideo({ url: 'https://www.youtube.com/watch?v=hOavoHSG7qc' });

        const response = await jsonRequest('/videos', 'POST', { url: 'https://youtu.be/hOavoHSG7qc?t=565' });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'This video has already been added.', videoId: saved.id });
        assert.equal(fetchMock.mock.callCount(), 0);
        assert.equal((await testDb.select().from(videosTable)).length, 1);
    });
});

describe('refreshing a video', () => {
    it('refreshes metadata and subtitle status from the YouTube video page', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            assert.equal(new URL(String(input)).hostname, 'www.youtube.com');
            return watchPage({
                title: 'Video title',
                author: 'Channel name',
                channelId: 'UCExampleChannelId',
                lengthSeconds: '1593',
            });
        });
        const video = await addVideo({ subtitleCheckFailed: true });

        const response = await app.request(`/videos/${video.id}/refresh`, { method: 'POST' });

        assert.equal(response.status, 200);
        const saved = await findVideo(video.id);
        assert.equal(saved.title, 'Video title');
        assert.equal(saved.channelName, 'Channel name');
        assert.equal(saved.channelId, 'UCExampleChannelId');
        assert.equal(saved.durationSeconds, 1593);
        assert.equal(saved.englishSubtitles, true);
        assert.equal(saved.subtitleCheckFailed, false);
        assert.ok(saved.subtitleCheckedAt instanceof Date);
        // Found during a manual refresh, so the scheduled check must not send ntfy later.
        assert.ok(saved.subtitleNotifiedAt instanceof Date);
        assert.deepEqual(await response.json(), {
            title: 'Video title',
            channelName: 'Channel name',
            channelId: 'UCExampleChannelId',
            publishedAt: null,
            durationSeconds: 1593,
            englishSubtitles: true,
            subtitleCheckedAt: saved.subtitleCheckedAt?.toISOString(),
            subtitleCheckFailed: false,
        });
    });

    it('starts a cooldown, during which YouTube is not asked again', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        let requests = 0;
        t.mock.method(globalThis, 'fetch', async () => {
            requests += 1;
            return watchPage({ title: 'Video title', author: 'Channel name', lengthSeconds: '1593' });
        });
        const video = await addVideo();

        const first = await app.request(`/videos/${video.id}/refresh`, { method: 'POST' });
        const second = await app.request(`/videos/${video.id}/refresh`, { method: 'POST' });

        assert.equal(first.status, 200);
        assert.equal(second.status, 429);
        assert.equal(second.headers.get('Retry-After'), '300');
        const body = await second.json();
        assert.equal(body.error, 'Refresh cooldown active.');
        assert.ok(body.refreshRemainingMs > 0);
        assert.equal(requests, 1);
    });

    it('keeps the saved subtitle snapshot when YouTube cannot be reached', async (t) => {
        setEnv(t, 'YOUTUBE_API_KEY', undefined);
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube video page unavailable.');
        });
        const checkedAt = new Date('2026-01-01T00:00:00.000Z');
        const video = await addVideo({
            title: 'Saved video title',
            channelName: 'Saved channel name',
            englishSubtitles: true,
            subtitleCheckedAt: checkedAt,
        });

        const response = await app.request(`/videos/${video.id}/refresh`, { method: 'POST' });

        assert.equal(response.status, 200);
        const saved = await findVideo(video.id);
        assert.equal(saved.title, 'Saved video title');
        assert.equal(saved.channelName, 'Saved channel name');
        assert.equal(saved.englishSubtitles, true);
        assert.deepEqual(saved.subtitleCheckedAt, checkedAt);
        assert.equal(saved.subtitleCheckFailed, true);
    });

    it('answers 404 for an unknown video', async () => {
        const response = await app.request('/videos/99/refresh', { method: 'POST' });

        assert.equal(response.status, 404);
    });
});

describe('editing video details', () => {
    // A watched video with all details; only the artist is required (ADR 0024).
    async function addWatchedVideoData() {
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
        const [otherArtist] = await testDb.insert(artistsTable).values({ name: 'ARTMS' }).returning();
        const [sooMin, kotone] = await testDb.insert(membersTable).values([
            { artistId: artist.id, name: 'SooMin' },
            { artistId: artist.id, name: 'Kotone' },
        ]).returning();
        const [heejin] = await testDb.insert(membersTable).values({ artistId: otherArtist.id, name: 'HeeJin' }).returning();
        await testDb.insert(keywordsTable).values([{ name: 'funny' }, { name: 'cute' }]);
        const video = await addVideo();
        const details = {
            description: 'Funny moment',
            publishedAt: '2026-11-30',
            rating: 9,
            skipped: false,
            status: 'watched',
            artistId: artist.id,
            isCollaboration: false,
            memberIds: [sooMin.id],
            keywords: ['funny', 'cute'],
            positionSeconds: 2283,
        };
        return { video, details, sooMin, kotone, heejin };
    }

    it('saves the details and the members of a video', async () => {
        const { video, details, sooMin } = await addWatchedVideoData();

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', details);

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), details);
        const saved = await findVideo(video.id);
        assert.equal(saved.description, 'Funny moment');
        assert.equal(saved.publishedAt, '2026-11-30');
        assert.equal(saved.rating, 9);
        assert.equal(saved.status, 'watched');
        assert.equal(saved.artistId, details.artistId);
        assert.deepEqual(saved.keywords, ['funny', 'cute']);
        assert.equal(saved.positionSeconds, 2283);
        assert.deepEqual(await savedMemberIds(video.id), [sooMin.id]);
    });

    it('replaces the members and keeps the position when none is sent', async () => {
        const { video, details, kotone } = await addWatchedVideoData();
        await jsonRequest(`/videos/${video.id}`, 'PATCH', details);
        const { positionSeconds: _positionSeconds, ...detailsWithoutPosition } = details;

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', {
            ...detailsWithoutPosition,
            memberIds: [kotone.id, kotone.id],
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await savedMemberIds(video.id), [kotone.id]);
        assert.equal((await findVideo(video.id)).positionSeconds, 2283);
    });

    it('remembers when a video was watched for the first time', async () => {
        const { video, details } = await addWatchedVideoData();
        const before = new Date();

        await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, status: 'watching' });
        assert.equal((await findVideo(video.id)).watchedAt, null);

        await jsonRequest(`/videos/${video.id}`, 'PATCH', details);
        const { watchedAt } = await findVideo(video.id);
        assert.ok(watchedAt && watchedAt >= before && watchedAt <= new Date());

        const list = await (await app.request('/videos')).json();
        assert.equal(list.videos[0].watchedAt, watchedAt.toISOString());
    });

    it('keeps the first date when a video is watched again', async () => {
        const { video, details } = await addWatchedVideoData();
        const watchedAt = new Date('2026-03-01T20:00:00.000Z');
        await testDb.update(videosTable).set({ status: 'watched', watchedAt }).where(eq(videosTable.id, video.id));

        await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, status: 'to-watch' });
        await jsonRequest(`/videos/${video.id}`, 'PATCH', details);

        assert.deepEqual((await findVideo(video.id)).watchedAt, watchedAt);
    });

    it('does not invent a date when an already watched video is edited', async () => {
        const { video, details } = await addWatchedVideoData();
        await testDb.update(videosTable).set({ status: 'watched' }).where(eq(videosTable.id, video.id));

        await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, rating: 7 });

        const saved = await findVideo(video.id);
        assert.equal(saved.rating, 7);
        assert.equal(saved.watchedAt, null);
    });

    it('archives a video without an artist and remembers when it was seen', async () => {
        const { video, details } = await addWatchedVideoData();
        const before = new Date();

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, status: 'archived', artistId: null, memberIds: [] });

        assert.equal(response.status, 200);
        const saved = await findVideo(video.id);
        assert.equal(saved.status, 'archived');
        assert.equal(saved.artistId, null);
        assert.ok(saved.watchedAt && saved.watchedAt >= before);
    });

    it('does not invent a date when an already watched video is archived', async () => {
        const { video, details } = await addWatchedVideoData();
        await testDb.update(videosTable).set({ status: 'watched' }).where(eq(videosTable.id, video.id));

        await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, status: 'archived' });

        const saved = await findVideo(video.id);
        assert.equal(saved.status, 'archived');
        assert.equal(saved.watchedAt, null);
    });

    it('requires an artist for a watched video', async () => {
        const { video, details } = await addWatchedVideoData();

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, artistId: null, memberIds: [] });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'An artist is required when a video is marked as watched.' });
        assert.equal((await findVideo(video.id)).status, 'to-watch');
    });

    it('saves a watched video without rating, members and description', async () => {
        const { video, details } = await addWatchedVideoData();

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, rating: null, memberIds: [], description: '  ' });

        assert.equal(response.status, 200);
        const saved = await findVideo(video.id);
        assert.equal(saved.status, 'watched');
        assert.equal(saved.rating, null);
        assert.equal(saved.description, null);
        assert.deepEqual(await savedMemberIds(video.id), []);
    });

    it('saves a skipped video without a rating and rejects a skip with a rating', async () => {
        const { video, details } = await addWatchedVideoData();

        const both = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, skipped: true });
        assert.equal(both.status, 400);
        assert.equal((await findVideo(video.id)).skipped, false);

        const skipped = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, rating: null, skipped: true });
        assert.equal(skipped.status, 200);
        assert.equal((await skipped.json()).skipped, true);
        const saved = await findVideo(video.id);
        assert.equal(saved.skipped, true);
        assert.equal(saved.rating, null);
    });

    it('rejects an invalid position and unknown keywords', async () => {
        const { video, details } = await addWatchedVideoData();

        const invalidPosition = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, positionSeconds: -1 });
        assert.equal(invalidPosition.status, 400);

        const unknownKeyword = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, keywords: ['unknown'] });
        assert.equal(unknownKeyword.status, 400);
        assert.deepEqual(await unknownKeyword.json(), { error: 'Unknown keywords: unknown.' });

        assert.equal((await findVideo(video.id)).status, 'to-watch');
    });

    it('answers 404 for an artist or a member that does not exist', async () => {
        const { video, details } = await addWatchedVideoData();

        const unknownArtist = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, artistId: 99 });
        assert.equal(unknownArtist.status, 404);
        assert.deepEqual(await unknownArtist.json(), { error: 'The selected artist does not exist.' });

        const unknownMember = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, memberIds: [99] });
        assert.equal(unknownMember.status, 404);
        assert.deepEqual(await unknownMember.json(), { error: 'One or more selected members do not exist.' });
    });

    it('allows members of another artist only in a collaboration', async () => {
        const { video, details, sooMin, heejin } = await addWatchedVideoData();
        const memberIds = [sooMin.id, heejin.id];

        const rejected = await jsonRequest(`/videos/${video.id}`, 'PATCH', { ...details, memberIds });
        assert.equal(rejected.status, 400);
        assert.deepEqual(await rejected.json(), {
            error: 'Selected members must belong to the chosen artist unless this is a collaboration.',
        });

        const collaboration = await jsonRequest(`/videos/${video.id}`, 'PATCH', {
            ...details,
            memberIds,
            isCollaboration: true,
        });
        assert.equal(collaboration.status, 200);
        assert.deepEqual(await savedMemberIds(video.id), [sooMin.id, heejin.id].sort());
    });

    it('rejects members without an artist', async () => {
        const { video, details, sooMin } = await addWatchedVideoData();

        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', {
            ...details,
            status: 'to-watch',
            artistId: null,
            memberIds: [sooMin.id],
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Select an artist before assigning members.' });
    });

    it('answers 404 for an unknown video', async () => {
        const { details } = await addWatchedVideoData();

        const response = await jsonRequest('/videos/99', 'PATCH', details);

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Video not found.' });
    });
});

describe('deleting a video', () => {
    it('deletes the video with its members and highlights, but not the members themselves', async () => {
        const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
        const [member] = await testDb.insert(membersTable).values({ artistId: artist.id, name: 'SooMin' }).returning();
        const video = await addVideo({ artistId: artist.id });
        await testDb.insert(videoMembersTable).values({ videoId: video.id, memberId: member.id });
        await testDb.insert(videoHighlightsTable).values({ videoId: video.id, description: 'Laugh', positionSeconds: 5 });

        const response = await app.request(`/videos/${video.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.equal(await response.text(), '');
        assert.deepEqual(await testDb.select().from(videosTable), []);
        assert.deepEqual(await testDb.select().from(videoMembersTable), []);
        assert.deepEqual(await testDb.select().from(videoHighlightsTable), []);
        assert.equal((await testDb.select().from(membersTable)).length, 1);
    });

    it('answers an id that cannot exist with 404 instead of asking the database', async () => {
        const response = await app.request('/videos/abc', { method: 'DELETE' });

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Video not found.' });
    });
});

describe('watching a video again', () => {
    for (const status of ['watched', 'archived']) {
        it(`saves every time for a video that is ${status}, and keeps the first date`, async () => {
            const watchedAt = new Date('2026-03-01T20:00:00.000Z');
            const video = await addVideo({ status, watchedAt });
            const before = new Date();

            const first = await jsonRequest(`/videos/${video.id}/rewatches`, 'POST', { watchedAt: null });
            const second = await jsonRequest(`/videos/${video.id}/rewatches`, 'POST', { watchedAt: null });

            assert.equal(first.status, 201);
            assert.equal(second.status, 201);
            const { videos } = await (await app.request('/videos')).json();
            assert.deepEqual(videos[0].rewatches, [await first.json(), await second.json()]);
            assert.ok(new Date(videos[0].rewatches[0].watchedAt) >= before);
            assert.deepEqual(await findVideo(video.id), video);
        });
    }

    it('rejects a video that was not seen yet or does not exist', async () => {
        const video = await addVideo({ status: 'watching' });

        assert.equal((await jsonRequest(`/videos/${video.id}/rewatches`, 'POST', { watchedAt: null })).status, 400);
        assert.equal((await jsonRequest('/videos/999/rewatches', 'POST', { watchedAt: null })).status, 404);
        assert.equal((await testDb.select().from(videoRewatchesTable)).length, 0);
    });

    it('brings back a deleted time at its old place, and rejects an invalid one', async () => {
        const video = await addVideo({ status: 'watched' });
        await testDb.insert(videoRewatchesTable).values({ videoId: video.id, watchedAt: new Date('2026-06-01T20:00:00.000Z') });

        const restored = await jsonRequest(`/videos/${video.id}/rewatches`, 'POST', { watchedAt: '2026-05-01T20:00:00.000Z' });
        const invalid = await jsonRequest(`/videos/${video.id}/rewatches`, 'POST', { watchedAt: 'yesterday' });

        assert.equal(restored.status, 201);
        assert.equal(invalid.status, 400);
        const { videos } = await (await app.request('/videos')).json();
        assert.deepEqual(videos[0].rewatches.map((rewatch: { watchedAt: string }) => rewatch.watchedAt), [
            '2026-05-01T20:00:00.000Z',
            '2026-06-01T20:00:00.000Z',
        ]);
    });

    it('takes back one time, but only through its own video', async () => {
        const video = await addVideo({ status: 'watched' });
        const other = await addVideo({ url: 'https://www.youtube.com/watch?v=hOavoHSG7qc', status: 'watched' });
        const [mistake, kept] = await testDb.insert(videoRewatchesTable).values([
            { videoId: video.id, watchedAt: new Date('2026-05-01T20:00:00.000Z') },
            { videoId: video.id, watchedAt: new Date('2026-06-01T20:00:00.000Z') },
        ]).returning();

        assert.equal((await app.request(`/videos/${other.id}/rewatches/${mistake.id}`, { method: 'DELETE' })).status, 404);
        assert.equal((await app.request(`/videos/${video.id}/rewatches/${mistake.id}`, { method: 'DELETE' })).status, 204);

        const left = await testDb.select().from(videoRewatchesTable);
        assert.deepEqual(left.map((rewatch) => rewatch.id), [kept.id]);
    });

    it('is deleted together with the video', async () => {
        const video = await addVideo({ status: 'watched' });
        await testDb.insert(videoRewatchesTable).values({ videoId: video.id });

        assert.equal((await app.request(`/videos/${video.id}`, { method: 'DELETE' })).status, 204);

        assert.equal((await testDb.select().from(videoRewatchesTable)).length, 0);
    });
});

describe('related videos', () => {
    /** Three episodes, saved in another order than they were published. */
    async function addEpisodes() {
        const second = await addVideo({ url: 'https://www.youtube.com/watch?v=episode0002', publishedAt: '2026-02-01' });
        const first = await addVideo({ url: 'https://www.youtube.com/watch?v=episode0001', publishedAt: '2026-01-01' });
        const third = await addVideo({ url: 'https://www.youtube.com/watch?v=episode0003', publishedAt: '2026-03-01' });
        return { first, second, third };
    }

    async function groupVideoIds(videoId: number): Promise<number[]> {
        const { videos } = await (await app.request('/videos')).json();
        return videos.find((video: { id: number }) => video.id === videoId).groupVideoIds;
    }

    function setRelated(videoId: number, videoIds: unknown) {
        return jsonRequest(`/videos/${videoId}/related`, 'PUT', { videoIds });
    }

    it('links videos so that each one lists the whole group, oldest first', async () => {
        const { first, second, third } = await addEpisodes();

        assert.equal((await setRelated(third.id, [second.id, first.id])).status, 204);

        assert.deepEqual(await groupVideoIds(first.id), [first.id, second.id, third.id]);
        assert.deepEqual(await groupVideoIds(second.id), [first.id, second.id, third.id]);
        assert.deepEqual(await groupVideoIds(third.id), [first.id, second.id, third.id]);
    });

    it('lists the group also for a single video, without its internal id', async () => {
        const { first, second } = await addEpisodes();
        await setRelated(first.id, [second.id]);

        const video = await (await app.request('/videos/youtube/episode0001')).json();

        assert.deepEqual(video.groupVideoIds, [first.id, second.id]);
        assert.equal('groupId' in video, false);
    });

    it('releases a video that is no longer in the list, and all with an empty one', async () => {
        const { first, second, third } = await addEpisodes();
        await setRelated(first.id, [second.id, third.id]);

        await setRelated(first.id, [second.id]);
        assert.deepEqual(await groupVideoIds(first.id), [first.id, second.id]);
        assert.deepEqual(await groupVideoIds(third.id), []);

        await setRelated(first.id, []);
        assert.deepEqual(await groupVideoIds(first.id), []);
        assert.deepEqual(await groupVideoIds(second.id), []);
        assert.equal((await testDb.select().from(videoGroupsTable)).length, 0);
    });

    it('joins two groups when a video of another one is added', async () => {
        const { first, second, third } = await addEpisodes();
        await setRelated(second.id, [third.id]);

        await setRelated(first.id, [second.id]);

        assert.deepEqual(await groupVideoIds(first.id), [first.id, second.id, third.id]);
        assert.equal((await testDb.select().from(videoGroupsTable)).length, 1);
    });

    it('dissolves the group when only one of its videos is left', async () => {
        const { first, second, third } = await addEpisodes();
        await setRelated(first.id, [second.id, third.id]);

        await app.request(`/videos/${second.id}`, { method: 'DELETE' });
        assert.deepEqual(await groupVideoIds(first.id), [first.id, third.id]);

        await app.request(`/videos/${third.id}`, { method: 'DELETE' });
        assert.deepEqual(await groupVideoIds(first.id), []);
        assert.equal((await testDb.select().from(videoGroupsTable)).length, 0);
    });

    it('rejects unknown videos and an invalid list without changing anything', async () => {
        const { first, second } = await addEpisodes();
        await setRelated(first.id, [second.id]);

        assert.equal((await setRelated(999, [first.id])).status, 404);
        assert.equal((await setRelated(first.id, [999])).status, 404);
        assert.equal((await setRelated(first.id, ['2'])).status, 400);
        assert.deepEqual(await groupVideoIds(first.id), [first.id, second.id]);
    });

    it('suggests videos of the same channel with a similar title', async () => {
        const video = await addVideo({ url: 'https://www.youtube.com/watch?v=episode0001', title: 'Office Crisis EP1', channelId: 'UCSame' });
        const similar = await addVideo({ url: 'https://www.youtube.com/watch?v=episode0002', title: 'Office Crisis EP2', channelId: 'UCSame' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=episode0003', title: 'Office Crisis EP3', channelId: 'UCOther' });

        const response = await app.request(`/videos/${video.id}/related/suggestions`);

        assert.deepEqual(await response.json(), { videoIds: [similar.id] });
        assert.equal((await app.request('/videos/999/related/suggestions')).status, 404);
    });
});
