import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { subDays } from 'date-fns';
import { asc, eq } from 'drizzle-orm';
import { entertainmentChannelsTable, newVideosTable, subscriptionsTable } from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { watchPage } from '../testing/watch-page.js';
import { setYouTubeApiKey } from '../testing/youtube-api-key.js';
import { subscribeToChanges } from './live-updates.js';
import { checkSubscriptions, findCheckToCatchUp, millisecondsUntilNextSubscriptionCheck } from './subscription-checker.js';

beforeEach(resetTestDatabase);

const HOUR = 60 * 60 * 1000;

type YouTubeVideo = { id: string; title?: string; publishedAt?: Date; duration?: string };

/**
 * Answers the Data API with these videos per channel; a channel that is missing fails with 404.
 * Returns the requested URLs. The lists can be changed between two checks.
 */
function mockYouTube(t: TestContext, videosByChannel: Record<string, YouTubeVideo[]>) {
    setYouTubeApiKey(t, 'test-api-key');
    const requests: URL[] = [];
    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        requests.push(url);
        if (url.pathname.endsWith('/playlistItems')) {
            const channelId = url.searchParams.get('playlistId')!.replace(/^UULF/, 'UC');
            const videos = videosByChannel[channelId];
            if (!videos) {
                return new Response(null, { status: 404 });
            }
            return Response.json({
                items: videos.map((video) => ({
                    snippet: { title: video.title ?? video.id },
                    contentDetails: { videoId: video.id, videoPublishedAt: (video.publishedAt ?? new Date()).toISOString() },
                })),
            });
        }
        if (url.pathname === '/watch') {
            return watchPage(['en']);
        }
        const ids = url.searchParams.get('id')!.split(',');
        const videos = Object.values(videosByChannel).flat().filter((video) => ids.includes(video.id));
        return Response.json({ items: videos.map((video) => ({ id: video.id, contentDetails: { duration: video.duration ?? 'PT10M' } })) });
    });
    return requests;
}

async function subscribe(youtubeChannelId: string, lastCheckedAt: Date | null = null) {
    await testDb.insert(subscriptionsTable).values({ youtubeChannelId, lastCheckedAt });
}

function savedVideos() {
    return testDb.select().from(newVideosTable).orderBy(asc(newVideosTable.youtubeVideoId));
}

async function savedVideoIds() {
    return (await savedVideos()).map((video) => video.youtubeVideoId);
}

describe('checkSubscriptions', () => {
    it('saves the videos of the last 30 days with their length', async (t) => {
        const publishedAt = subDays(new Date(), 2);
        const requests = mockYouTube(t, {
            UCtriples: [
                { id: 'new', title: '딸기공주🍓 | SSSnack', publishedAt, duration: 'PT2M39S' },
                { id: 'old', publishedAt: subDays(new Date(), 31) },
            ],
        });
        await subscribe('UCtriples');

        await checkSubscriptions(new Date());

        const videos = await savedVideos();
        assert.deepEqual(videos.map((video) => video.youtubeVideoId), ['new']);
        assert.equal(videos[0].youtubeChannelId, 'UCtriples');
        assert.equal(videos[0].title, '딸기공주🍓 | SSSnack');
        assert.deepEqual(videos[0].publishedAt, publishedAt);
        assert.equal(videos[0].durationSeconds, 159);
        assert.equal(videos[0].dismissedAt, null);
        // The playlist without Shorts, and no question about the old video.
        assert.equal(requests[0].searchParams.get('playlistId'), 'UULFtriples');
        assert.equal(requests[1].searchParams.get('id'), 'new');
        const [subscription] = await testDb.select().from(subscriptionsTable);
        assert.ok(subscription.lastCheckedAt);
        assert.equal(subscription.lastCheckFailed, false);
    });

    it('looks for English subtitles of the videos it found', async (t) => {
        mockYouTube(t, { UCtriples: [{ id: 'korean00000', title: '비하인드' }] });
        await testDb.insert(entertainmentChannelsTable).values({
            name: 'tripleS', url: 'https://www.youtube.com/@triples/videos', youtubeChannelId: 'UCtriples',
        });
        await subscribe('UCtriples');

        await checkSubscriptions(new Date());

        assert.equal((await savedVideos())[0].englishSubtitles, true);
    });

    it('asks again only for a length that is still missing', async (t) => {
        const premiere: YouTubeVideo = { id: 'premiere', duration: 'P0D' };
        const requests = mockYouTube(t, { UCtriples: [{ id: 'known' }, premiere] });
        await subscribe('UCtriples');
        await checkSubscriptions(new Date());
        assert.deepEqual((await savedVideos()).map((video) => video.durationSeconds), [600, null]);

        premiere.duration = 'PT5M';
        await checkSubscriptions(new Date());

        assert.equal(requests.at(-1)!.searchParams.get('id'), 'premiere');
        assert.deepEqual((await savedVideos()).map((video) => video.durationSeconds), [600, 300]);

        requests.length = 0;
        await checkSubscriptions(new Date());
        assert.deepEqual(requests.map((url) => url.pathname), ['/youtube/v3/playlistItems']);
    });

    it('takes over a changed title and keeps a dismissed video dismissed', async (t) => {
        const video: YouTubeVideo = { id: 'video', title: 'Before' };
        mockYouTube(t, { UCtriples: [video] });
        await subscribe('UCtriples');
        await checkSubscriptions(new Date());
        await testDb.update(newVideosTable).set({ dismissedAt: new Date() });

        video.title = 'After';
        await checkSubscriptions(new Date());

        const [saved] = await savedVideos();
        assert.equal(saved.title, 'After');
        assert.ok(saved.dismissedAt);
    });

    it('deletes videos after 30 days', async (t) => {
        mockYouTube(t, { UCtriples: [] });
        await subscribe('UCtriples');
        await testDb.insert(newVideosTable).values([
            { youtubeVideoId: 'day-29', youtubeChannelId: 'UCtriples', title: 'A', publishedAt: subDays(new Date(), 29) },
            { youtubeVideoId: 'day-31', youtubeChannelId: 'UCtriples', title: 'B', publishedAt: subDays(new Date(), 31) },
        ]);

        await checkSubscriptions(new Date());

        assert.deepEqual(await savedVideoIds(), ['day-29']);
    });

    it('marks a failed channel, goes on with the next and recovers', async (t) => {
        t.mock.method(console, 'error', () => {});
        const videosByChannel: Record<string, YouTubeVideo[]> = { UCworks: [{ id: 'video' }] };
        mockYouTube(t, videosByChannel);
        await subscribe('UCbroken');
        await subscribe('UCworks');
        async function hasFailed(youtubeChannelId: string) {
            const [subscription] = await testDb.select().from(subscriptionsTable).where(eq(subscriptionsTable.youtubeChannelId, youtubeChannelId));
            return subscription.lastCheckFailed;
        }

        await checkSubscriptions(new Date());
        assert.equal(await hasFailed('UCbroken'), true);
        assert.equal(await hasFailed('UCworks'), false);
        assert.deepEqual(await savedVideoIds(), ['video']);

        videosByChannel.UCbroken = [];
        await checkSubscriptions(new Date());
        assert.equal(await hasFailed('UCbroken'), false);
    });

    it('fails without an API key instead of silently finding nothing', async (t) => {
        t.mock.method(console, 'error', () => {});
        setYouTubeApiKey(t, undefined);
        await subscribe('UCtriples');

        await checkSubscriptions(new Date());

        const [subscription] = await testDb.select().from(subscriptionsTable);
        assert.equal(subscription.lastCheckFailed, true);
    });

    it('checks only the channels that are due', async (t) => {
        const requests = mockYouTube(t, { UCdue: [], UCnever: [], UCchecked: [] });
        const dueSince = new Date(2026, 11, 28, 12, 0);
        await subscribe('UCdue', new Date(2026, 11, 28, 9, 0));
        await subscribe('UCchecked', new Date(2026, 11, 28, 12, 1));
        await subscribe('UCnever');

        await checkSubscriptions(dueSince);

        assert.deepEqual(requests.map((url) => url.searchParams.get('playlistId')).sort(), ['UULFdue', 'UULFnever']);
    });

    it('tells the open pages only when something changed', async (t) => {
        mockYouTube(t, { UCtriples: [{ id: 'video' }] });
        const listener = t.mock.fn();
        t.after(subscribeToChanges(listener));
        await subscribe('UCtriples');

        await checkSubscriptions(new Date());
        await checkSubscriptions(new Date());

        assert.equal(listener.mock.callCount(), 1);
    });

    it('skips an item YouTube sends without a date, e.g. a private video', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        t.mock.method(globalThis, 'fetch', async () => Response.json({
            items: [{ snippet: { title: 'Private video' }, contentDetails: { videoId: 'private' } }],
        }));
        await subscribe('UCtriples');

        await checkSubscriptions(new Date());

        assert.deepEqual(await savedVideos(), []);
    });
});

describe('check times', () => {
    it('checks every three hours from 9:00 to 21:00', () => {
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 11, 28, 8, 0)), HOUR);
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 11, 28, 9, 0)), 3 * HOUR);
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 11, 28, 20, 30)), HOUR / 2);
    });

    it('waits over night until 9:00', () => {
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 11, 28, 21, 0)), 12 * HOUR);
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 11, 29, 0, 0)), 9 * HOUR);
    });

    it('stays at 9:00 Berlin time when daylight saving time starts', (t) => {
        const previousTimeZone = process.env.TZ;
        process.env.TZ = 'Europe/Berlin';
        t.after(() => {
            if (previousTimeZone === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = previousTimeZone;
            }
        });

        // The clocks jump from 2:00 to 3:00 on 29 March 2026, so the night is one hour shorter.
        assert.equal(millisecondsUntilNextSubscriptionCheck(new Date(2026, 2, 28, 21, 0)), 11 * HOUR);
    });

    it('catches up on the latest check of the day, but not at night', () => {
        assert.deepEqual(findCheckToCatchUp(new Date(2026, 11, 28, 14, 30)), new Date(2026, 11, 28, 12, 0));
        assert.deepEqual(findCheckToCatchUp(new Date(2026, 11, 28, 21, 59)), new Date(2026, 11, 28, 21, 0));
        assert.equal(findCheckToCatchUp(new Date(2026, 11, 28, 22, 0)), null);
        assert.equal(findCheckToCatchUp(new Date(2026, 11, 28, 8, 59)), null);
    });
});
