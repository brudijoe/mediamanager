import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { artistsTable, entertainmentChannelsTable, newVideosTable, subscriptionsTable, youtubeChannelsTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { setYouTubeApiKey } from './testing/youtube-api-key.js';

beforeEach(resetTestDatabase);

const TRIPLES = { name: 'tripleS official', url: 'https://www.youtube.com/@triplescosmos/videos', youtubeChannelId: 'UCtriples' };
const DEFAULT_RULES = { series: [], everythingElse: 'length', minSeconds: 300, maxSeconds: 3000 };

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

async function getJson(path: string) {
    const response = await app.request(path);
    assert.equal(response.status, 200, path);
    return response.json();
}

async function addArtistChannel(artistName: string, values: Partial<typeof youtubeChannelsTable.$inferInsert> = {}) {
    const [artist] = await testDb.insert(artistsTable).values({ name: artistName }).returning();
    await testDb.insert(youtubeChannelsTable).values({ artistId: artist.id, ...TRIPLES, ...values });
    return { id: artist.id, name: artistName };
}

/** YouTube has one video of 10 minutes, or does not answer at all. */
function mockYouTube(t: TestContext, { isReachable = true } = {}) {
    setYouTubeApiKey(t, 'test-api-key');
    return t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
        if (!isReachable) {
            return new Response(null, { status: 500 });
        }
        if (String(input).includes('/playlistItems')) {
            return Response.json({ items: [{
                snippet: { title: 'In Taipei Behind' },
                contentDetails: { videoId: 'W8p6aeXaXZM', videoPublishedAt: new Date().toISOString() },
            }] });
        }
        return Response.json({ items: [{ id: 'W8p6aeXaXZM', contentDetails: { duration: 'PT10M' } }] });
    });
}

async function subscribeWithVideos(videos: Array<{ title: string; durationSeconds?: number }>) {
    await addArtistChannel('tripleS');
    await testDb.insert(subscriptionsTable).values({ youtubeChannelId: TRIPLES.youtubeChannelId });
    if (videos.length > 0) {
        await testDb.insert(newVideosTable).values(videos.map((video, index) => ({
            youtubeVideoId: `video-${index}`.padEnd(11, '-'),
            youtubeChannelId: TRIPLES.youtubeChannelId,
            publishedAt: new Date(Date.now() - index * 1000),
            durationSeconds: 600,
            ...video,
        })));
    }
}

describe('GET /subscriptions', () => {
    it('lists each saved channel once by name, with whose it is', async () => {
        const tripleS = await addArtistChannel('tripleS');
        const aria = await addArtistChannel('Aria', { type: 'fan' });
        // Not known to YouTube yet, and one without videos.
        await addArtistChannel('RESCENE', { youtubeChannelId: null });
        await addArtistChannel('Effie', { type: 'music', youtubeChannelId: 'UCeffie' });
        await testDb.insert(entertainmentChannelsTable).values({ name: 'BeHaind', url: 'https://www.youtube.com/@BeHaind/videos', youtubeChannelId: 'UCbehaind' });

        const { channels } = await getJson('/subscriptions');

        assert.deepEqual(channels, [
            { name: 'BeHaind', url: 'https://www.youtube.com/@BeHaind/videos', youtubeChannelId: 'UCbehaind', imageFile: null, artists: [], subscription: null },
            { ...TRIPLES, imageFile: null, artists: [{ ...tripleS, channelType: 'official' }, { ...aria, channelType: 'fan' }], subscription: null },
        ]);
    });
});

describe('subscribing', () => {
    it('starts with the default rules and finds the videos at once', async (t) => {
        mockYouTube(t);
        await addArtistChannel('tripleS');

        const response = await jsonRequest('/subscriptions', 'POST', { youtubeChannelId: TRIPLES.youtubeChannelId });

        assert.equal(response.status, 201);
        const { lastCheckedAt, ...subscription } = await response.json();
        assert.ok(lastCheckedAt);
        assert.deepEqual(subscription, { ...DEFAULT_RULES, hiddenCount: 0, lastCheckFailed: false });
        const { videos } = await getJson('/new-videos');
        assert.deepEqual(videos.map((video: { title: string }) => video.title), ['In Taipei Behind']);
    });

    it('works while YouTube does not answer, and says so', async (t) => {
        t.mock.method(console, 'error', () => {});
        mockYouTube(t, { isReachable: false });
        await addArtistChannel('tripleS');

        const response = await jsonRequest('/subscriptions', 'POST', { youtubeChannelId: TRIPLES.youtubeChannelId });

        assert.equal(response.status, 201);
        assert.equal((await response.json()).lastCheckFailed, true);
    });

    it('keeps the rules when the channel is already subscribed to', async (t) => {
        const fetchMock = mockYouTube(t);
        await subscribeWithVideos([]);
        await jsonRequest('/subscriptions/UCtriples', 'PUT', { ...DEFAULT_RULES, maxSeconds: null });

        const response = await jsonRequest('/subscriptions', 'POST', { youtubeChannelId: TRIPLES.youtubeChannelId });

        assert.equal(response.status, 201);
        assert.equal((await response.json()).maxSeconds, null);
        assert.equal(fetchMock.mock.callCount(), 0);
    });

    it('accepts only a saved channel', async () => {
        assert.equal((await jsonRequest('/subscriptions', 'POST', { youtubeChannelId: 'UCunknown' })).status, 404);
        assert.equal((await jsonRequest('/subscriptions', 'POST', {})).status, 400);
    });

    it('ends with its videos when the user unsubscribes', async () => {
        await subscribeWithVideos([{ title: 'Behind' }]);

        assert.equal((await app.request('/subscriptions/UCtriples', { method: 'DELETE' })).status, 204);
        assert.equal((await app.request('/subscriptions/UCtriples', { method: 'DELETE' })).status, 404);

        assert.equal((await getJson('/subscriptions')).channels[0].subscription, null);
        assert.deepEqual((await getJson('/new-videos')).videos, []);
    });
});

describe('rules of a subscription', () => {
    it('count for videos already found and give the reason for each hidden one', async () => {
        await subscribeWithVideos([
            { title: 'Snack | SSSnack', durationSeconds: 159 },
            { title: 'Nien | SecretBase season2' },
            { title: 'Teaser', durationSeconds: 25 },
            { title: 'Behind' },
        ]);

        const response = await jsonRequest('/subscriptions/UCtriples', 'PUT', {
            ...DEFAULT_RULES,
            series: [{ name: ' SSSnack ', action: 'show' }, { name: 'SecretBase', action: 'hide' }],
        });

        assert.equal(response.status, 200);
        const subscription = await response.json();
        assert.deepEqual(subscription.series, [{ name: 'SSSnack', action: 'show' }, { name: 'SecretBase', action: 'hide' }]);
        assert.equal(subscription.hiddenCount, 2);
        const shown = (await getJson('/new-videos')).videos;
        assert.deepEqual(shown.map((video: { title: string }) => video.title), ['Snack | SSSnack', 'Behind']);
        const hidden = (await getJson('/subscriptions/UCtriples/hidden-videos')).videos;
        assert.deepEqual(
            hidden.map((video: { title: string; reason: string; seriesName: string | null }) => [video.title, video.reason, video.seriesName]),
            [['Nien | SecretBase season2', 'series', 'SecretBase'], ['Teaser', 'too-short', null]],
        );
    });

    it('replace the earlier ones', async () => {
        await subscribeWithVideos([]);
        await jsonRequest('/subscriptions/UCtriples', 'PUT', { ...DEFAULT_RULES, series: [{ name: 'SIGNAL', action: 'hide' }] });

        const response = await jsonRequest('/subscriptions/UCtriples', 'PUT', { ...DEFAULT_RULES, series: [{ name: 'SIGNAL', action: 'show' }] });

        assert.deepEqual((await response.json()).series, [{ name: 'SIGNAL', action: 'show' }]);
    });

    it('are rejected with a series twice, limits the wrong way round or an empty name', async () => {
        await subscribeWithVideos([]);
        for (const rules of [
            { series: [{ name: 'SIGNAL', action: 'show' }, { name: 'signal', action: 'hide' }] },
            { minSeconds: 3000, maxSeconds: 300 },
            { series: [{ name: ' ', action: 'hide' }] },
            { everythingElse: 'maybe' },
        ]) {
            const response = await jsonRequest('/subscriptions/UCtriples', 'PUT', { ...DEFAULT_RULES, ...rules });
            assert.equal(response.status, 400, JSON.stringify(rules));
        }
    });
});

describe('finding series', () => {
    it('suggests the ones without a rule', async () => {
        await subscribeWithVideos(['A | SIGNAL 1', 'B | SIGNAL 2', 'C | SSSnack', 'D | SSSnack', 'E'].map((title) => ({ title })));
        await jsonRequest('/subscriptions/UCtriples', 'PUT', { ...DEFAULT_RULES, series: [{ name: 'SIGNAL', action: 'show' }] });

        assert.deepEqual(await getJson('/subscriptions/UCtriples/series-suggestions'), { suggestions: [{ name: 'SSSnack', videoCount: 2 }] });
    });

    it('counts how many videos a text matches', async () => {
        await subscribeWithVideos(['A | SIGNAL 1', 'B | signal 2', 'C'].map((title) => ({ title })));

        assert.deepEqual(await getJson('/subscriptions/UCtriples/matches?text=SIGNAL'), { matchCount: 2, videoCount: 3 });
        assert.equal((await app.request('/subscriptions/UCtriples/matches?text=')).status, 400);
        assert.equal((await app.request('/subscriptions/UCtriples/matches')).status, 400);
    });
});

it('answers 404 for every part of a channel that is not subscribed to', async () => {
    await addArtistChannel('tripleS');
    for (const path of ['hidden-videos', 'series-suggestions', 'matches?text=SIGNAL']) {
        assert.equal((await app.request(`/subscriptions/UCtriples/${path}`)).status, 404, path);
    }
    assert.equal((await jsonRequest('/subscriptions/UCtriples', 'PUT', DEFAULT_RULES)).status, 404);
});
