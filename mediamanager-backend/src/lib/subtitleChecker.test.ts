import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import { videosTable } from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { subscribeToChanges } from './live-updates.js';
import {
    checkAllVideos,
    checkVideo,
    millisecondsUntilNextCheck,
    needsSubtitleCheck,
} from './subtitleChecker.js';

beforeEach(resetTestDatabase);

const MINUTE = 60 * 1000;
// Subtitles matter only for Korean videos, so most tests use a Korean title.
const KOREAN_TITLE = '트리플에스 비하인드';
const HOUR = 60 * MINUTE;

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

function enableNotifications(t: TestContext) {
    setEnv(t, 'NTFY_TOPIC', 'test-topic');
    setEnv(t, 'NTFY_SERVER', 'https://ntfy.example');
}

// A watch page with English captions, or without any when `captions` is false.
function watchPage(title: string, captions = true) {
    const playerResponse: Record<string, unknown> = {
        videoDetails: { title, author: 'Example Channel' },
    };
    if (captions) {
        playerResponse.captions = {
            playerCaptionsTracklistRenderer: {
                captionTracks: [{ languageCode: 'en', vssId: '.en' }],
            },
        };
    }
    return new Response(`ytInitialPlayerResponse = ${JSON.stringify(playerResponse)};`);
}

/**
 * Answers YouTube with `answer` and ntfy with 200. Returns the requested URLs
 * and the bodies sent to ntfy.
 */
function mockFetch(t: TestContext, answer: (url: string) => Response | Promise<Response>) {
    const youtubeUrls: string[] = [];
    const notifications: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith('https://ntfy.example/')) {
            notifications.push(String(init?.body));
            return new Response(null, { status: 200 });
        }
        youtubeUrls.push(url);
        return answer(url);
    });
    return { youtubeUrls, notifications };
}

async function addVideo(values: Partial<typeof videosTable.$inferInsert> = {}) {
    const [video] = await testDb
        .insert(videosTable)
        .values({ url: 'https://www.youtube.com/watch?v=wfaL-baiNUo', ...values })
        .returning();
    return video;
}

/** Counts how often the open pages are told to reload. */
function countReloads(t: TestContext) {
    const reloads = { count: 0 };
    t.after(subscribeToChanges(() => {
        reloads.count += 1;
    }));
    return reloads;
}

async function findVideo(id: number) {
    const [video] = await testDb.select().from(videosTable).where(eq(videosTable.id, id));
    return video;
}

describe('checking one video', () => {
    it('saves the result and sends one notification when English subtitles are found', async (t) => {
        enableNotifications(t);
        const { youtubeUrls, notifications } = mockFetch(t, () => watchPage(KOREAN_TITLE));
        const video = await addVideo({ subtitleCheckFailed: true });

        await checkVideo(video.id);

        const saved = await findVideo(video.id);
        assert.equal(saved.title, KOREAN_TITLE);
        assert.equal(saved.channelName, 'Example Channel');
        assert.equal(saved.englishSubtitles, true);
        assert.equal(saved.subtitleCheckFailed, false);
        assert.ok(saved.subtitleCheckedAt instanceof Date);
        assert.ok(saved.subtitleNotifiedAt instanceof Date);
        assert.deepEqual(notifications, [
            `Example Channel\n${KOREAN_TITLE}\nhttps://www.youtube.com/watch?v=wfaL-baiNUo`,
        ]);

        // A second check asks YouTube again, but does not announce the subtitles twice.
        await checkVideo(video.id);
        assert.equal(youtubeUrls.length, 2);
        assert.equal(notifications.length, 1);
    });

    it('does not notify about subtitles on a video that is not Korean', async (t) => {
        enableNotifications(t);
        const { notifications } = mockFetch(t, () => watchPage('A Town Called Panic (Full Movie)'));
        const video = await addVideo();

        await checkVideo(video.id);

        assert.equal((await findVideo(video.id)).englishSubtitles, true);
        assert.deepEqual(notifications, []);
    });

    it('does not notify when no English subtitles are found', async (t) => {
        enableNotifications(t);
        const { notifications } = mockFetch(t, () => watchPage(KOREAN_TITLE, false));
        const video = await addVideo();

        await checkVideo(video.id);

        const saved = await findVideo(video.id);
        assert.equal(saved.englishSubtitles, false);
        assert.equal(saved.subtitleNotifiedAt, null);
        assert.deepEqual(notifications, []);
    });

    it('tries the notification again on the next check when ntfy fails', async (t) => {
        enableNotifications(t);
        t.mock.method(console, 'error', () => {});
        let ntfyAvailable = false;
        let notificationsSent = 0;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            if (String(input).startsWith('https://ntfy.example/')) {
                if (!ntfyAvailable) {
                    return new Response(null, { status: 500 });
                }
                notificationsSent += 1;
                return new Response(null, { status: 200 });
            }
            return watchPage(KOREAN_TITLE);
        });
        const video = await addVideo();

        await checkVideo(video.id);
        assert.equal((await findVideo(video.id)).subtitleNotifiedAt, null);

        ntfyAvailable = true;
        await checkVideo(video.id);
        assert.equal(notificationsSent, 1);
        assert.ok((await findVideo(video.id)).subtitleNotifiedAt instanceof Date);
    });

    it('marks the check as failed when YouTube is unavailable', async (t) => {
        mockFetch(t, () => {
            throw new Error('YouTube is unavailable.');
        });
        const video = await addVideo({ title: 'Saved title', englishSubtitles: false });

        await assert.rejects(checkVideo(video.id), /YouTube is unavailable/);

        const saved = await findVideo(video.id);
        assert.equal(saved.subtitleCheckFailed, true);
        // The last known result stays.
        assert.equal(saved.title, 'Saved title');
        assert.equal(saved.englishSubtitles, false);
    });

    it('does not mark the video as failed when YouTube throttles the requests', async (t) => {
        mockFetch(t, () => new Response('Too Many Requests', { status: 429 }));
        const video = await addVideo();

        await assert.rejects(checkVideo(video.id), /HTTP 429/);

        assert.equal((await findVideo(video.id)).subtitleCheckFailed, false);
    });

    it('marks subtitles named in the title as available without sending a notification', async (t) => {
        enableNotifications(t);
        // Burned-in subtitles are not listed as caption tracks.
        const { youtubeUrls, notifications } = mockFetch(t, () => watchPage('Variety show episode 1 [ENG SUB]', false));
        const video = await addVideo({ url: 'https://www.youtube.com/watch?v=HlfI9dUVdw8' });

        await checkVideo(video.id);

        assert.equal((await findVideo(video.id)).englishSubtitles, true);
        assert.equal(youtubeUrls.length, 1);
        assert.deepEqual(notifications, []);
    });

    it('returns null for an unknown video without asking YouTube', async (t) => {
        const { youtubeUrls } = mockFetch(t, () => watchPage(KOREAN_TITLE));

        assert.equal(await checkVideo(99), null);
        assert.deepEqual(youtubeUrls, []);
    });
});

describe('daily check of all videos', () => {
    it('asks YouTube only about videos whose answer is still open', async (t) => {
        const { youtubeUrls } = mockFetch(t, () => watchPage(KOREAN_TITLE, false));
        await addVideo({ url: 'https://www.youtube.com/watch?v=openVideo01', status: 'to-watch' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=openVideo02', status: 'watching', englishSubtitles: false });
        await addVideo({ url: 'https://www.youtube.com/watch?v=watchedVid1', status: 'watched' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=foundSubs01', englishSubtitles: true });
        await addVideo({
            url: 'https://www.youtube.com/watch?v=movieVideo1',
            title: 'Austin Archives, A Town Called Panic (Full Movie)',
            englishSubtitles: false,
        });

        await checkAllVideos();

        const checkedIds = youtubeUrls.map((url) => new URL(url).searchParams.get('v')).sort();
        assert.deepEqual(checkedIds, ['openVideo01', 'openVideo02']);
    });

    it('goes on with the next video when one check fails', async (t) => {
        t.mock.method(console, 'error', () => {});
        mockFetch(t, (url) => {
            if (url.includes('v=brokenVideo')) {
                throw new Error('YouTube is unavailable.');
            }
            return watchPage(KOREAN_TITLE);
        });
        const broken = await addVideo({ url: 'https://www.youtube.com/watch?v=brokenVideo' });
        const working = await addVideo({ url: 'https://www.youtube.com/watch?v=workingVid1' });

        await checkAllVideos();

        assert.equal((await findVideo(broken.id)).subtitleCheckFailed, true);
        assert.equal((await findVideo(working.id)).englishSubtitles, true);
    });

    it('stops when YouTube throttles', async (t) => {
        t.mock.method(console, 'error', () => {});
        const { youtubeUrls } = mockFetch(t, () => new Response('Too Many Requests', { status: 429 }));
        const reloads = countReloads(t);
        await addVideo({ url: 'https://www.youtube.com/watch?v=firstVideo1' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=secondVideo' });

        await checkAllVideos();

        assert.equal(youtubeUrls.length, 1);
        // Nothing was saved, so there is nothing to show.
        assert.equal(reloads.count, 0);
    });

    it('tells the open pages once, after all videos are checked', async (t) => {
        mockFetch(t, () => watchPage(KOREAN_TITLE));
        const reloads = countReloads(t);
        await addVideo({ url: 'https://www.youtube.com/watch?v=firstVideo1' });
        await addVideo({ url: 'https://www.youtube.com/watch?v=secondVideo' });

        await checkAllVideos();

        assert.equal(reloads.count, 1);
    });

    it('does not tell the open pages when no video had to be checked', async (t) => {
        const reloads = countReloads(t);
        await addVideo({ status: 'watched' });

        await checkAllVideos();

        assert.equal(reloads.count, 0);
    });
});

describe('which videos are checked and when', () => {
    it('checks only videos that are not watched and have no English subtitles yet', () => {
        const title = KOREAN_TITLE;
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: null, title }), true);
        assert.equal(needsSubtitleCheck({ status: 'watching', englishSubtitles: false, title }), true);
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: true, title }), false);
        assert.equal(needsSubtitleCheck({ status: 'watched', englishSubtitles: false, title }), false);
        assert.equal(needsSubtitleCheck({ status: 'watched', englishSubtitles: null, title }), false);
        assert.equal(needsSubtitleCheck({ status: 'archived', englishSubtitles: false, title }), false);
    });

    it('checks no video whose title is not Korean', () => {
        const title = 'Austin Archives, A Town Called Panic (Full Movie)';
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: false, title }), false);
    });

    it('checks a video whose title is still unknown', () => {
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: null, title: null }), true);
    });

    // Dates are built in local time, like the scheduler works, so the tests pass in every time zone.
    it('schedules the check for 6:00 the same day when it is earlier', () => {
        assert.equal(millisecondsUntilNextCheck(new Date(2026, 11, 13, 5, 30)), 30 * MINUTE);
    });

    it('schedules the check for 6:00 the next day when it is 6:00 or later', () => {
        assert.equal(millisecondsUntilNextCheck(new Date(2026, 11, 13, 6, 0)), 24 * HOUR);
        assert.equal(millisecondsUntilNextCheck(new Date(2026, 11, 13, 23, 0)), 7 * HOUR);
    });

    it('stays at 6:00 Berlin time when daylight saving time starts', (t) => {
        setEnv(t, 'TZ', 'Europe/Berlin');

        // The clocks jump from 2:00 to 3:00 on 29 March 2026, so the night is one hour shorter.
        assert.equal(millisecondsUntilNextCheck(new Date(2026, 2, 28, 23, 0)), 6 * HOUR);
    });
});
