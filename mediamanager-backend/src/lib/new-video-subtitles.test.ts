import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { subDays } from 'date-fns';
import { asc } from 'drizzle-orm';
import { entertainmentChannelsTable, newVideosTable, subscriptionsTable } from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { watchPage } from '../testing/watch-page.js';
import { subscribeToChanges } from './live-updates.js';
import { checkNewVideoSubtitles } from './new-video-subtitles.js';

const CHANNEL_ID = 'UCtriples';

beforeEach(async () => {
    await resetTestDatabase();
    await testDb.insert(entertainmentChannelsTable).values({
        name: 'tripleS', url: 'https://www.youtube.com/@triples/videos', youtubeChannelId: CHANNEL_ID,
    });
    await testDb.insert(subscriptionsTable).values({ youtubeChannelId: CHANNEL_ID });
});

async function addNewVideo(youtubeVideoId: string, values: Partial<typeof newVideosTable.$inferInsert> = {}) {
    await testDb.insert(newVideosTable).values({
        youtubeVideoId, youtubeChannelId: CHANNEL_ID, title: '비하인드', publishedAt: new Date(), durationSeconds: 600, ...values,
    });
}

/** Answers with a watch page whose captions have these languages; a number is a failed answer. Returns the ids asked for. */
function mockWatchPages(t: TestContext, answers: Record<string, string[] | number>) {
    const requestedIds: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
        const id = new URL(String(input)).searchParams.get('v')!;
        requestedIds.push(id);
        const answer = answers[id];
        if (typeof answer === 'number') {
            return new Response(null, { status: answer });
        }
        return watchPage(answer);
    });
    return requestedIds;
}

async function savedVideos() {
    return testDb.select().from(newVideosTable).orderBy(asc(newVideosTable.youtubeVideoId));
}

async function savedSubtitles() {
    return Object.fromEntries((await savedVideos()).map((video) => [video.youtubeVideoId, video.englishSubtitles]));
}

async function failedIds() {
    return (await savedVideos()).filter((video) => video.subtitleCheckFailed).map((video) => video.youtubeVideoId);
}

describe('checkNewVideoSubtitles', () => {
    it('saves whether a video has English subtitles and tells the open pages once', async (t) => {
        await addNewVideo('english0000');
        await addNewVideo('korean00000');
        mockWatchPages(t, { english0000: ['ko', 'en'], korean00000: ['ko'] });
        const listener = t.mock.fn();
        t.after(subscribeToChanges(listener));

        await checkNewVideoSubtitles();

        assert.deepEqual(await savedSubtitles(), { english0000: true, korean00000: false });
        assert.equal(listener.mock.callCount(), 1);
    });

    it('asks only about videos the user sees and whose answer is open', async (t) => {
        await addNewVideo('open0000000');
        await addNewVideo('yesterday00', { englishSubtitles: false, subtitleCheckedAt: subDays(new Date(), 1) });
        await addNewVideo('today000000', { englishSubtitles: false, subtitleCheckedAt: new Date() });
        await addNewVideo('found000000', { englishSubtitles: true, subtitleCheckedAt: subDays(new Date(), 1) });
        await addNewVideo('tooshort000', { durationSeconds: 30 });
        await addNewVideo('dismissed00', { dismissedAt: new Date() });
        await addNewVideo('notkorean00', { title: 'Vlog' });
        await addNewVideo('intitle0000', { title: '[ENG SUB] 브이로그' });
        const requestedIds = mockWatchPages(t, { open0000000: [], yesterday00: [] });

        await checkNewVideoSubtitles();

        assert.deepEqual(requestedIds.sort(), ['open0000000', 'yesterday00']);
    });

    it('goes on after a broken video and tries it again next time', async (t) => {
        t.mock.method(console, 'error', () => {});
        await addNewVideo('broken00000', { publishedAt: new Date() });
        await addNewVideo('works000000', { publishedAt: subDays(new Date(), 1) });
        const answers: Record<string, string[] | number> = { broken00000: 500, works000000: ['en'] };
        mockWatchPages(t, answers);

        await checkNewVideoSubtitles();
        assert.deepEqual(await savedSubtitles(), { broken00000: null, works000000: true });
        assert.deepEqual(await failedIds(), ['broken00000']);

        answers.broken00000 = ['en'];
        await checkNewVideoSubtitles();
        assert.deepEqual(await savedSubtitles(), { broken00000: true, works000000: true });
        assert.deepEqual(await failedIds(), []);
    });

    it('stops when YouTube throttles', async (t) => {
        t.mock.method(console, 'error', () => {});
        await addNewVideo('first000000', { publishedAt: new Date() });
        await addNewVideo('second00000', { publishedAt: subDays(new Date(), 1) });
        const requestedIds = mockWatchPages(t, { first000000: 429, second00000: ['en'] });

        await checkNewVideoSubtitles();

        assert.deepEqual(requestedIds, ['first000000']);
        // It says nothing about the video, which is simply tried again.
        assert.deepEqual(await failedIds(), []);
    });
});
