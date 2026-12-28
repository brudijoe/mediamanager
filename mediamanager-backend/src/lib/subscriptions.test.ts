import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import app from '../app.js';
import {
    artistsTable,
    entertainmentChannelsTable,
    newVideosTable,
    subscriptionSeriesTable,
    subscriptionsTable,
    youtubeChannelsTable,
} from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { setYouTubeApiKey } from '../testing/youtube-api-key.js';

beforeEach(resetTestDatabase);

const CHANNEL_ID = 'UCtriples';
const CHANNEL_URL = `https://www.youtube.com/channel/${CHANNEL_ID}/videos`;

async function addArtistChannel(artistName: string) {
    const [artist] = await testDb.insert(artistsTable).values({ name: artistName }).returning();
    const [channel] = await testDb.insert(youtubeChannelsTable)
        .values({ artistId: artist.id, name: 'Channel', url: CHANNEL_URL, youtubeChannelId: CHANNEL_ID })
        .returning();
    return channel;
}

async function subscribe(youtubeChannelId = CHANNEL_ID) {
    await testDb.insert(subscriptionsTable).values({ youtubeChannelId });
}

async function subscribedIds() {
    const subscriptions = await testDb.select().from(subscriptionsTable);
    return subscriptions.map((subscription) => subscription.youtubeChannelId);
}

async function deleteChannel(path: string) {
    const response = await app.request(path, { method: 'DELETE' });
    assert.equal(response.status, 204);
}

describe('subscriptions of channels that are gone', () => {
    it('ends with its series and videos when the channel is deleted, others stay', async () => {
        const channel = await addArtistChannel('tripleS');
        await testDb.insert(entertainmentChannelsTable).values({ name: 'BeHaind', url: 'https://www.youtube.com/@BeHaind/videos', youtubeChannelId: 'UCbehaind' });
        await subscribe();
        await subscribe('UCbehaind');
        await testDb.insert(subscriptionSeriesTable).values({ youtubeChannelId: CHANNEL_ID, name: 'SIGNAL', action: 'show' });
        await testDb.insert(newVideosTable).values({ youtubeVideoId: 'video-1', youtubeChannelId: CHANNEL_ID, title: 'SIGNAL', publishedAt: new Date() });

        await deleteChannel(`/artists/youtube-channels/${channel.id}`);

        assert.deepEqual(await subscribedIds(), ['UCbehaind']);
        assert.deepEqual(await testDb.select().from(subscriptionSeriesTable), []);
        assert.deepEqual(await testDb.select().from(newVideosTable), []);
    });

    it('stays while another artist still has the channel', async () => {
        const first = await addArtistChannel('tripleS');
        const second = await addArtistChannel('Aria');
        await subscribe();

        await deleteChannel(`/artists/youtube-channels/${first.id}`);
        assert.deepEqual(await subscribedIds(), [CHANNEL_ID]);

        await deleteChannel(`/artists/youtube-channels/${second.id}`);
        assert.deepEqual(await subscribedIds(), []);
    });

    it('ends when a channel of Entertainment is deleted', async () => {
        const [channel] = await testDb.insert(entertainmentChannelsTable)
            .values({ name: 'BeHaind', url: 'https://www.youtube.com/@BeHaind/videos', youtubeChannelId: 'UCbehaind' })
            .returning();
        await subscribe('UCbehaind');

        await deleteChannel(`/entertainment-channels/${channel.id}`);

        assert.deepEqual(await subscribedIds(), []);
    });

    it('ends when the link is changed to another channel, not when it is saved unchanged', async (t) => {
        const channel = await addArtistChannel('tripleS');
        await subscribe();
        setYouTubeApiKey(t, 'test-api-key');
        let answeredId = CHANNEL_ID;
        t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [{ id: answeredId, snippet: { title: 'Channel' } }] }));
        async function saveLink(url: string) {
            const response = await app.request(`/artists/youtube-channels/${channel.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url, type: 'official' }),
            });
            assert.equal(response.status, 200);
        }

        await saveLink(CHANNEL_URL);
        assert.deepEqual(await subscribedIds(), [CHANNEL_ID]);

        answeredId = 'UCother';
        await saveLink('https://www.youtube.com/channel/UCother/videos');
        assert.deepEqual(await subscribedIds(), []);
    });

    it('ends when the channel becomes one on YouTube Music, which has no videos', async (t) => {
        const channel = await addArtistChannel('tripleS');
        await subscribe();
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [{ id: CHANNEL_ID, snippet: { title: 'Channel' } }] }));

        const response = await app.request(`/artists/youtube-channels/${channel.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: CHANNEL_URL, type: 'music' }),
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await subscribedIds(), []);
    });
});
