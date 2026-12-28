import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { subDays } from 'date-fns';
import app from './app.js';
import { artistsTable, entertainmentChannelsTable, newVideosTable, subscriptionSeriesTable, subscriptionsTable, videosTable, youtubeChannelsTable } from './db/schema.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { watchPage } from './testing/watch-page.js';

beforeEach(resetTestDatabase);

const CHANNEL_ID = 'UCbehaind';

async function subscribeToChannel() {
    await testDb.insert(entertainmentChannelsTable).values({
        name: 'BeHaind',
        url: 'https://www.youtube.com/@BeHaind/videos',
        youtubeChannelId: CHANNEL_ID,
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
            artists: [],
            subtitlesNeeded: false,
            englishSubtitles: null,
            subtitleCheckFailed: false,
            refreshRemainingMs: 0,
        });
    });

    it('names every artist the channel is saved for', async () => {
        await testDb.insert(subscriptionsTable).values({ youtubeChannelId: CHANNEL_ID });
        const artists = await testDb.insert(artistsTable)
            .values([{ name: 'tripleS', type: 'girl-group' }, { name: 'ARTMS', type: 'girl-group' }])
            .returning({ id: artistsTable.id, name: artistsTable.name });
        await testDb.insert(youtubeChannelsTable).values(artists.map((artist) => ({
            artistId: artist.id, name: 'Subs', url: 'https://www.youtube.com/@subs/videos', youtubeChannelId: CHANNEL_ID, type: 'fan' as const,
        })));
        await addNewVideo('video');

        const { videos } = await (await app.request('/new-videos')).json();

        assert.deepEqual(videos[0].artists, artists);
    });

    it('tells whether a video needs and has English subtitles', async () => {
        await subscribeToChannel();
        await addNewVideo('unknown', { title: '직캠' });
        await addNewVideo('found', { title: '비하인드', englishSubtitles: true });
        await addNewVideo('in-title', { title: '[ENG SUB] 브이로그', englishSubtitles: false });

        const { videos } = await (await app.request('/new-videos')).json();

        const subtitles = videos.map((video: Record<string, unknown>) => [video.title, video.subtitlesNeeded, video.englishSubtitles]);
        assert.deepEqual(subtitles.sort(), [['[ENG SUB] 브이로그', true, true], ['비하인드', true, true], ['직캠', true, null]]);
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

describe('GET /new-videos/:youtubeVideoId/series-suggestions', () => {
    it('suggests the parts of the title, also for a dismissed video', async () => {
        await subscribeToChannel();
        await addNewVideo('video', { title: 'Born to act? | SIGNAL 261228', dismissedAt: new Date() });
        await addNewVideo('other', { title: 'Gifts | SIGNAL 261222' });

        const response = await app.request(`/new-videos/${youtubeId('video')}/series-suggestions`);

        assert.equal(response.status, 200);
        const { suggestions } = await response.json();
        assert.ok(suggestions.some((suggestion: { name: string; videoCount: number }) =>
            suggestion.name === 'SIGNAL' && suggestion.videoCount === 2));
    });

    it('answers 404 for a video that is not among the new ones', async () => {
        assert.equal((await app.request('/new-videos/unknown/series-suggestions')).status, 404);
    });
});

describe('hiding the series of a video', () => {
    function hideSeries(name: string, series: string) {
        return app.request(`/new-videos/${youtubeId(name)}/hidden-series`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: series }),
        });
    }

    async function hiddenTitles() {
        const { videos } = await (await app.request(`/subscriptions/${CHANNEL_ID}/hidden-videos`)).json();
        return videos.map((video: { title: string }) => video.title);
    }

    async function savedSeries() {
        const series = await testDb.select().from(subscriptionSeriesTable).orderBy(subscriptionSeriesTable.id);
        return series.map(({ name, action }) => ({ name, action }));
    }

    it('brings the dismissed video back together with the others when the rule is deleted', async () => {
        await subscribeToChannel();
        await addNewVideo('clicked', { title: 'One | Day MIXX', dismissedAt: new Date() });
        await addNewVideo('open', { title: 'Two | Day MIXX', publishedAt: subDays(new Date(), 1) });
        await addNewVideo('earlier', { title: 'Three | Day MIXX', dismissedAt: new Date() });

        assert.equal((await hideSeries('clicked', 'day mixx')).status, 204);

        assert.deepEqual(await listedTitles(), []);
        assert.deepEqual(await hiddenTitles(), ['One | Day MIXX', 'Two | Day MIXX']);

        await testDb.delete(subscriptionSeriesTable);
        // The one dismissed on its own stays away.
        assert.deepEqual(await listedTitles(), ['One | Day MIXX', 'Two | Day MIXX']);
    });

    it('keeps the video dismissed when the rules would still show it', async () => {
        await subscribeToChannel();
        await addNewVideo('clicked', { title: 'One | Day MIXX', dismissedAt: new Date() });

        await hideSeries('clicked', 'Another series');

        assert.deepEqual(await listedTitles(), []);
        assert.deepEqual(await hiddenTitles(), []);
    });

    it('changes a series that was shown and keeps the others', async () => {
        await subscribeToChannel();
        await addNewVideo('clicked', { title: 'One | SIGNAL' });
        await testDb.insert(subscriptionSeriesTable).values([
            { youtubeChannelId: CHANNEL_ID, name: 'SIGNAL', action: 'show' },
            { youtubeChannelId: CHANNEL_ID, name: 'SSSnack', action: 'show' },
        ]);

        await hideSeries('clicked', 'signal');

        assert.deepEqual(await savedSeries(), [{ name: 'SIGNAL', action: 'hide' }, { name: 'SSSnack', action: 'show' }]);
        assert.deepEqual(await hiddenTitles(), ['One | SIGNAL']);
    });

    it('refuses an unknown video, an empty text and more series than the rules can hold', async () => {
        await subscribeToChannel();
        await addNewVideo('clicked');
        assert.equal((await hideSeries('unknown', 'SIGNAL')).status, 404);
        assert.equal((await hideSeries('clicked', ' ')).status, 400);

        await testDb.insert(subscriptionSeriesTable).values(Array.from({ length: 100 }, (_, index) => (
            { youtubeChannelId: CHANNEL_ID, name: `Series ${index}`, action: 'show' as const }
        )));
        assert.equal((await hideSeries('clicked', 'One more')).status, 400);
        assert.equal((await hideSeries('clicked', 'Series 7')).status, 204);
    });
});

describe('refreshing a new video', () => {
    async function refresh(name: string) {
        return app.request(`/new-videos/${youtubeId(name)}/refresh`, { method: 'POST' });
    }

    async function listedVideo() {
        const { videos } = await (await app.request('/new-videos')).json();
        return videos[0];
    }

    it('looks for subtitles and a missing length, then waits before asking YouTube again', async (t) => {
        await subscribeToChannel();
        // Shown although the length is unknown.
        await testDb.update(subscriptionsTable).set({ everythingElse: 'show' });
        await addNewVideo('premiere', { title: '비하인드', durationSeconds: null, subtitleCheckFailed: true });
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => watchPage(['ko', 'en'], { lengthSeconds: '754' }));

        assert.equal((await refresh('premiere')).status, 204);

        const video = await listedVideo();
        assert.equal(video.englishSubtitles, true);
        assert.equal(video.subtitleCheckFailed, false);
        assert.equal(video.durationSeconds, 754);
        assert.ok(video.refreshRemainingMs > 0);

        const tooEarly = await refresh('premiere');
        assert.equal(tooEarly.status, 429);
        assert.equal(tooEarly.headers.get('Retry-After'), '300');
        assert.ok((await tooEarly.json()).refreshRemainingMs > 0);
        assert.equal(fetchMock.mock.callCount(), 1);
    });

    it('says that the check was not possible when YouTube does not answer', async (t) => {
        await subscribeToChannel();
        await addNewVideo('video', { title: '비하인드', englishSubtitles: false });
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }));

        assert.equal((await refresh('video')).status, 204);

        const video = await listedVideo();
        assert.equal(video.subtitleCheckFailed, true);
        assert.equal(video.englishSubtitles, false);
    });

    it('answers 404 for a video that is not among the new ones', async () => {
        assert.equal((await refresh('unknown')).status, 404);
    });
});
