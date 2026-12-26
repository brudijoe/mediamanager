import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { asc } from 'drizzle-orm';
import { artistsTable, youtubeChannelsTable } from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { setYouTubeApiKey } from '../testing/youtube-api-key.js';
import { backfillChannelIds } from './channel-id-backfill.js';
import { subscribeToChanges } from './live-updates.js';

beforeEach(resetTestDatabase);

async function addChannels(channels: Array<{ url: string; youtubeChannelId?: string }>) {
    const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS' }).returning();
    await testDb.insert(youtubeChannelsTable).values(channels.map((channel) => ({ artistId: artist.id, name: 'Channel', ...channel })));
}

async function savedIds() {
    const channels = await testDb.select().from(youtubeChannelsTable).orderBy(asc(youtubeChannelsTable.id));
    return channels.map((channel) => channel.youtubeChannelId);
}

describe('backfillChannelIds', () => {
    it('asks YouTube only for handles and tells the open pages', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [{ id: 'UCfromHandle' }] }));
        const listener = t.mock.fn();
        t.after(subscribeToChanges(listener));
        await addChannels([
            { url: 'https://www.youtube.com/@triplescosmos/videos' },
            { url: 'https://www.youtube.com/channel/UCfromLink/videos' },
            { url: 'https://www.youtube.com/@saved/videos', youtubeChannelId: 'UCsaved' },
        ]);

        await backfillChannelIds();

        assert.deepEqual(await savedIds(), ['UCfromHandle', 'UCfromLink', 'UCsaved']);
        assert.equal(fetchMock.mock.callCount(), 1);
        assert.equal(listener.mock.callCount(), 1);
    });

    it('leaves a channel open when YouTube fails and goes on with the next', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));
        await addChannels([
            { url: 'https://www.youtube.com/@triplescosmos/videos' },
            { url: 'https://www.youtube.com/channel/UCfromLink/videos' },
        ]);

        await backfillChannelIds();

        assert.deepEqual(await savedIds(), [null, 'UCfromLink']);
    });
});
