import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import app from './app.js';
import { artistsTable, youtubeChannelsTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { setYouTubeApiKey } from './testing/youtube-api-key.js';

// Not in artists.test.ts: every test file runs in its own process, and the requests of both
// together would exceed the limit for YouTube (lib/rate-limit.ts).

beforeEach(resetTestDatabase);

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

async function addArtist(values: Partial<typeof artistsTable.$inferInsert> = {}) {
    const [artist] = await testDb.insert(artistsTable).values({ name: 'tripleS', ...values }).returning();
    return artist;
}

async function addChannel(artistId: number, url = 'https://www.youtube.com/@triplescosmos/videos') {
    const [channel] = await testDb
        .insert(youtubeChannelsTable)
        .values({ artistId, name: '@triplescosmos', url })
        .returning();
    return channel;
}

async function savedChannels() {
    return testDb.select().from(youtubeChannelsTable);
}

describe('POST /artists/from-youtube-music', () => {
    const effie = { url: 'https://music.youtube.com/@effi3e', type: 'solo', gender: 'female', status: 'active' };

    // Answers like the YouTube Data API; without a title it knows no such channel.
    function mockYouTubeChannel(t: TestContext, title: string | null) {
        setYouTubeApiKey(t, 'test-api-key');
        return t.mock.method(globalThis, 'fetch', async () => Response.json({ items: title ? [{ id: 'UCeffie', snippet: { title } }] : [] }));
    }

    async function savedArtists() {
        return testDb.select().from(artistsTable);
    }

    it('creates an artist with its music channel', async (t) => {
        mockYouTubeChannel(t, 'Effie - Topic');

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 201);
        const [artist] = await savedArtists();
        assert.deepEqual(
            [artist.name, artist.type, artist.gender, artist.status],
            ['Effie', 'solo', 'female', 'active'],
        );
        assert.equal(artist.isMusicOnly, true);
        assert.equal((await response.json()).id, artist.id);
        const [channel] = await savedChannels();
        assert.deepEqual(
            [channel.artistId, channel.name, channel.url, channel.type],
            [artist.id, 'Effie', 'https://music.youtube.com/@effi3e', 'music'],
        );
        assert.equal(channel.youtubeChannelId, 'UCeffie');
    });

    it('leads to the saved artist with the same name', async (t) => {
        mockYouTubeChannel(t, 'EFFIE');
        const saved = await addArtist({ name: 'Effie' });

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 409);
        assert.equal((await response.json()).artistId, saved.id);
        assert.equal((await savedArtists()).length, 1);
        assert.deepEqual(await savedChannels(), []);
    });

    it('leads to the artist whose official channel it is, without asking YouTube', async (t) => {
        const fetchMock = mockYouTubeChannel(t, 'Another name');
        const saved = await addArtist({ name: 'Effie' });
        await addChannel(saved.id, 'https://www.youtube.com/@Effi3e/videos');

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 409);
        assert.equal((await response.json()).artistId, saved.id);
        assert.equal(fetchMock.mock.callCount(), 0);
    });

    it('adds a solo artist whose channel is saved as a member channel of the group', async (t) => {
        mockYouTubeChannel(t, 'Effie');
        const group = await addArtist({ name: 'A group' });
        const channel = await addChannel(group.id, 'https://www.youtube.com/@effi3e/videos');
        await testDb.update(youtubeChannelsTable).set({ type: 'member' }).where(eq(youtubeChannelsTable.id, channel.id));

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 201);
    });

    it('saves nothing when YouTube knows no such channel', async (t) => {
        mockYouTubeChannel(t, null);

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 404);
        assert.deepEqual(await savedArtists(), []);
    });

    it('saves nothing when YouTube is not reachable', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));
        t.mock.method(console, 'error', () => {});

        const response = await jsonRequest('/artists/from-youtube-music', 'POST', effie);

        assert.equal(response.status, 502);
        assert.deepEqual(await savedArtists(), []);
    });

    it('rejects other links and a missing choice', async () => {
        for (const input of [
            { ...effie, url: 'https://music.youtube.com/playlist?list=OLAK5uy_example' },
            { ...effie, type: undefined },
            { ...effie, gender: undefined },
        ]) {
            const response = await jsonRequest('/artists/from-youtube-music', 'POST', input);
            assert.equal(response.status, 400, JSON.stringify(input));
        }
        assert.deepEqual(await savedArtists(), []);
    });
});

describe('the YouTube id of an artist channel', () => {
    async function saveChannel(artistId: number, url: string) {
        const response = await jsonRequest(`/artists/${artistId}/youtube-channels`, 'POST', { url, type: 'official' });
        assert.equal(response.status, 201);
        return response.json();
    }

    it('comes from YouTube for a handle, and from the link without it', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ items: [{ id: 'UCtriples', snippet: { title: 'tripleS' } }] }));
        t.mock.method(console, 'error', () => {});
        const artist = await addArtist();

        const byHandle = await saveChannel(artist.id, 'https://www.youtube.com/@triplescosmos');
        fetchMock.mock.mockImplementation(async () => new Response(null, { status: 500 }));
        const byLink = await saveChannel(artist.id, 'https://www.youtube.com/channel/UCfromLink');

        assert.equal(byHandle.youtubeChannelId, 'UCtriples');
        assert.equal(byLink.youtubeChannelId, 'UCfromLink');
    });

    it('stays when the same link is saved while YouTube is not reachable, but not for another link', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const channel = await addChannel(artist.id);
        await testDb.update(youtubeChannelsTable).set({ youtubeChannelId: 'UCtriples' }).where(eq(youtubeChannelsTable.id, channel.id));
        const path = `/artists/youtube-channels/${channel.id}`;

        await jsonRequest(path, 'PATCH', { url: channel.url, type: 'fan' });
        assert.equal((await savedChannels())[0].youtubeChannelId, 'UCtriples');

        await jsonRequest(path, 'PATCH', { url: 'https://www.youtube.com/@another', type: 'fan' });
        assert.equal((await savedChannels())[0].youtubeChannelId, null);
    });
});
