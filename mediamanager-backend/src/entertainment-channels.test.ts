import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { entertainmentChannelsTable, videosTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { setYouTubeApiKey } from './testing/youtube-api-key.js';

beforeEach(resetTestDatabase);

const BEHAIND = {
    name: 'BeHaind',
    url: 'https://www.youtube.com/@BeHaind/videos',
    youtubeChannelId: 'UCBeHaindChannelId',
};

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

/** The YouTube Data API answers every channel lookup with these items. */
function mockYouTube(t: TestContext, items: unknown[]) {
    setYouTubeApiKey(t, 'test-api-key');
    t.mock.method(globalThis, 'fetch', async () => Response.json({ items }));
}

const behaindItem = { id: BEHAIND.youtubeChannelId, snippet: { title: BEHAIND.name } };

async function addChannel() {
    const [channel] = await testDb.insert(entertainmentChannelsTable).values(BEHAIND).returning();
    return channel;
}

async function addVideo(values: Partial<typeof videosTable.$inferInsert> = {}) {
    const [video] = await testDb.insert(videosTable)
        .values({ url: 'https://www.youtube.com/watch?v=oZ1amhRnooI', channelId: BEHAIND.youtubeChannelId, ...values })
        .returning();
    return video;
}

const watchedWithoutArtist = {
    description: null,
    publishedAt: '2026-12-01',
    rating: 8,
    skipped: false,
    status: 'watched',
    artistId: null,
    isCollaboration: false,
    memberIds: [],
    keywords: [],
};

describe('entertainment channels', () => {
    it('adds a channel with its name and id from YouTube and lists it', async (t) => {
        mockYouTube(t, [behaindItem]);

        const response = await jsonRequest('/entertainment-channels', 'POST', { url: 'https://www.youtube.com/@BeHaind' });

        assert.equal(response.status, 201);
        const list = await (await app.request('/entertainment-channels')).json();
        assert.equal(list.channels.length, 1);
        assert.equal(list.channels[0].name, 'BeHaind');
        assert.equal(list.channels[0].url, BEHAIND.url);
        assert.equal(list.channels[0].youtubeChannelId, BEHAIND.youtubeChannelId);
    });

    it('averages the ratings of the seen videos', async () => {
        await addChannel();
        await testDb.insert(entertainmentChannelsTable).values({ name: 'NileRed', url: 'https://www.youtube.com/@NileRed/videos', youtubeChannelId: 'UCNileRed' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=1', status: 'watched', rating: 9 });
        await addVideo({ url: 'https://www.youtube.com/watch?v=2', status: 'archived', rating: 4 });
        await addVideo({ url: 'https://www.youtube.com/watch?v=3', status: 'archived', skipped: true });
        // Not seen yet, or of another channel.
        await addVideo({ url: 'https://www.youtube.com/watch?v=4', status: 'watching', rating: 1 });
        await addVideo({ url: 'https://www.youtube.com/watch?v=5', status: 'watched', rating: 1, channelId: 'UCOther' });

        const { channels } = await (await app.request('/entertainment-channels')).json();

        assert.deepEqual(
            channels.map((channel: { name: string; rating: number | null }) => [channel.name, channel.rating]),
            [['BeHaind', 6.5], ['NileRed', null]],
        );
    });

    it('names the saved channel when it is added again, also through another link', async (t) => {
        mockYouTube(t, [behaindItem]);
        const saved = await addChannel();

        const response = await jsonRequest('/entertainment-channels', 'POST', {
            url: `https://www.youtube.com/channel/${BEHAIND.youtubeChannelId}`,
        });

        assert.equal(response.status, 409);
        assert.equal((await response.json()).channelId, saved.id);
    });

    it('saves nothing when YouTube does not know the channel or cannot be asked', async (t) => {
        mockYouTube(t, []);
        assert.equal((await jsonRequest('/entertainment-channels', 'POST', { url: BEHAIND.url })).status, 502);

        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));
        assert.equal((await jsonRequest('/entertainment-channels', 'POST', { url: BEHAIND.url })).status, 502);

        assert.deepEqual(await testDb.select().from(entertainmentChannelsTable), []);
    });

    it('rejects a link that is no channel', async () => {
        const response = await jsonRequest('/entertainment-channels', 'POST', { url: 'https://www.youtube.com/watch?v=oZ1amhRnooI' });

        assert.equal(response.status, 400);
    });

    it('adds a channel as active and changes only its status', async () => {
        const channel = await addChannel();
        assert.equal(channel.status, 'active');

        const response = await jsonRequest(`/entertainment-channels/${channel.id}`, 'PATCH', { status: 'inactive', url: 'https://www.youtube.com/@other' });

        assert.equal(response.status, 200);
        const [saved] = await testDb.select().from(entertainmentChannelsTable);
        assert.equal(saved.status, 'inactive');
        // The link cannot be edited.
        assert.equal(saved.url, BEHAIND.url);
    });

    it('rejects an unknown status and an unknown channel', async () => {
        const channel = await addChannel();

        assert.equal((await jsonRequest(`/entertainment-channels/${channel.id}`, 'PATCH', { status: 'disbanded' })).status, 400);
        assert.equal((await jsonRequest('/entertainment-channels/99', 'PATCH', { status: 'inactive' })).status, 404);
    });

    it('deletes a channel but keeps its videos', async () => {
        const channel = await addChannel();
        await addVideo();

        assert.equal((await app.request(`/entertainment-channels/${channel.id}`, { method: 'DELETE' })).status, 204);
        assert.equal((await app.request(`/entertainment-channels/${channel.id}`, { method: 'DELETE' })).status, 404);

        const { videos } = await (await app.request('/videos')).json();
        assert.equal(videos.length, 1);
        assert.equal(videos[0].entertainmentChannelId, null);
    });
});

describe('videos of an entertainment channel', () => {
    it('names the channel of a video, and none for other videos', async () => {
        const channel = await addChannel();
        await addVideo();
        await addVideo({ url: 'https://www.youtube.com/watch?v=wfaL-baiNUo', channelId: 'UCOther' });

        const { videos } = await (await app.request('/videos')).json();

        assert.deepEqual(
            videos.map((video: { entertainmentChannelId: number | null }) => video.entertainmentChannelId),
            [channel.id, null],
        );
    });

    it('can be watched without an artist only while the channel is saved', async () => {
        const video = await addVideo();
        assert.equal((await jsonRequest(`/videos/${video.id}`, 'PATCH', watchedWithoutArtist)).status, 400);

        await addChannel();
        const response = await jsonRequest(`/videos/${video.id}`, 'PATCH', watchedWithoutArtist);

        assert.equal(response.status, 200);
        const [saved] = await testDb.select().from(videosTable);
        assert.equal(saved.status, 'watched');
        assert.equal(saved.rating, 8);
        assert.ok(saved.watchedAt);
    });
});
