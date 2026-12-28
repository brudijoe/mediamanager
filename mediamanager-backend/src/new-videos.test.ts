import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { subDays } from 'date-fns';
import app from './app.js';
import { entertainmentChannelsTable, newVideosTable, subscriptionsTable, videosTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';

beforeEach(resetTestDatabase);

const CHANNEL_ID = 'UCbehaind';

async function subscribeToChannel() {
    await testDb.insert(entertainmentChannelsTable).values({
        name: 'BeHaind',
        url: 'https://www.youtube.com/@BeHaind/videos',
        youtubeChannelId: CHANNEL_ID,
        imageFile: 'channels/behaind.jpg',
    });
    await testDb.insert(subscriptionsTable).values({ youtubeChannelId: CHANNEL_ID });
}

// YouTube ids have 11 characters.
function youtubeId(name: string) {
    return name.padEnd(11, '-');
}

async function addNewVideo(name: string, values: Partial<typeof newVideosTable.$inferInsert> = {}) {
    await testDb.insert(newVideosTable).values({
        youtubeVideoId: youtubeId(name),
        youtubeChannelId: CHANNEL_ID,
        title: name,
        publishedAt: new Date(),
        durationSeconds: 600,
        ...values,
    });
}

async function listedTitles() {
    const { videos } = await (await app.request('/new-videos')).json();
    return videos.map((video: { title: string }) => video.title);
}

describe('GET /new-videos', () => {
    it('lists the videos the rules show, newest first, with their channel', async () => {
        await subscribeToChannel();
        const publishedAt = subDays(new Date(), 1);
        await addNewVideo('older', { publishedAt: subDays(new Date(), 2) });
        await addNewVideo('newer', { publishedAt });
        await addNewVideo('teaser', { durationSeconds: 30 });

        const response = await app.request('/new-videos');

        assert.equal(response.status, 200);
        const { videos } = await response.json();
        assert.deepEqual(videos.map((video: { title: string }) => video.title), ['newer', 'older']);
        assert.deepEqual(videos[0], {
            youtubeVideoId: 'newer------',
            url: 'https://www.youtube.com/watch?v=newer------',
            title: 'newer',
            thumbnailUrl: 'https://i.ytimg.com/vi/newer------/hqdefault.jpg',
            publishedAt: publishedAt.toISOString(),
            durationSeconds: 600,
            youtubeChannelId: CHANNEL_ID,
            channelName: 'BeHaind',
            channelImageFile: 'channels/behaind.jpg',
        });
    });

    it('leaves out a saved video, whichever form its link has', async () => {
        await subscribeToChannel();
        await addNewVideo('saved');
        await addNewVideo('open');
        await testDb.insert(videosTable).values({ url: `https://youtu.be/${youtubeId('saved')}?t=10` });

        assert.deepEqual(await listedTitles(), ['open']);
    });

    it('starts seven days before subscribing', async () => {
        await subscribeToChannel();
        await addNewVideo('day-6', { publishedAt: subDays(new Date(), 6) });
        await addNewVideo('day-8', { publishedAt: subDays(new Date(), 8) });

        assert.deepEqual(await listedTitles(), ['day-6']);
    });
});

describe('dismissing a new video', () => {
    it('takes it out of the list until it is undone', async () => {
        await subscribeToChannel();
        await addNewVideo('video');
        const path = `/new-videos/${youtubeId('video')}/dismissed`;

        assert.equal((await app.request(path, { method: 'PUT' })).status, 204);
        assert.deepEqual(await listedTitles(), []);

        assert.equal((await app.request(path, { method: 'DELETE' })).status, 204);
        assert.deepEqual(await listedTitles(), ['video']);
    });

    it('answers 404 for a video that is not among the new ones', async () => {
        assert.equal((await app.request('/new-videos/unknown/dismissed', { method: 'PUT' })).status, 404);
        assert.equal((await app.request('/new-videos/unknown/dismissed', { method: 'DELETE' })).status, 404);
    });
});
