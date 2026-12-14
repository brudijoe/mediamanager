import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { db } from '../db/index.js';
import { checkVideo, millisecondsUntilNextCheck, needsSubtitleCheck } from './subtitleChecker.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe('subtitle checker', () => {
    it('updates subtitle information and sends one notification when English subtitles are found', async (t) => {
        const previousTopic = process.env.NTFY_TOPIC;
        const previousServer = process.env.NTFY_SERVER;
        process.env.NTFY_TOPIC = 'test-topic';
        process.env.NTFY_SERVER = 'https://ntfy.example';
        t.after(() => {
            if (previousTopic === undefined) {
                delete process.env.NTFY_TOPIC;
            } else {
                process.env.NTFY_TOPIC = previousTopic;
            }
            if (previousServer === undefined) {
                delete process.env.NTFY_SERVER;
            } else {
                process.env.NTFY_SERVER = previousServer;
            }
        });

        const video = {
            id: 8,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: null,
            channelName: null,
            englishSubtitles: null,
            subtitleCheckFailed: true,
            subtitleNotifiedAt: null,
        };
        let storedVideo: Record<string, unknown> = video;
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [storedVideo] }),
            }),
        }));

        const updates: Array<Record<string, unknown>> = [];
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updates.push(values);
                const updatedVideo = { ...storedVideo, ...values };
                return {
                    where: () => ({
                        returning: async () => {
                            storedVideo = updatedVideo;
                            return [updatedVideo];
                        },
                    }),
                };
            },
        }));

        const requests: Array<{ url: string; init?: RequestInit }> = [];
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            requests.push({ url, init });
            if (url.startsWith('https://www.youtube.com/')) {
                return new Response(
                    'ytInitialPlayerResponse = {"videoDetails":{"title":"Video title","author":"Example Channel"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"languageCode":"en","vssId":".en"}]}}};',
                );
            }
            return new Response(null, { status: 200 });
        });

        const checkedVideo = await checkVideo(video.id);

        assert.equal(checkedVideo?.englishSubtitles, true);
        assert.equal(checkedVideo?.subtitleCheckFailed, false);
        assert.equal(updates[0].title, 'Video title');
        assert.equal(updates[0].channelName, 'Example Channel');
        assert.ok(updates[0].subtitleCheckedAt instanceof Date);
        assert.equal(updates[1].subtitleNotifiedAt instanceof Date, true);
        assert.equal(requests.length, 2);
        assert.equal(requests[1].url, 'https://ntfy.example/test-topic');
        assert.equal(
            requests[1].init?.body,
            'Example Channel\nVideo title\nhttps://www.youtube.com/watch?v=wfaL-baiNUo',
        );

        await checkVideo(video.id);
        assert.equal(requests.length, 3);
        assert.ok(requests[2].url.startsWith('https://www.youtube.com/'));
    });

    it('marks a scheduled subtitle check as failed when YouTube is unavailable', async (t) => {
        const video = {
            id: 9,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
        };
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [video] }),
            }),
        }));

        let updatedValues: Record<string, unknown> | undefined;
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updatedValues = values;
                return { where: async () => undefined };
            },
        }));
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube is unavailable.');
        });

        await assert.rejects(checkVideo(video.id), /YouTube is unavailable/);
        assert.deepEqual(updatedValues, { subtitleCheckFailed: true });
    });

    it('does not mark the video as failed when YouTube throttles the requests', async (t) => {
        const video = {
            id: 11,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
        };
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [video] }),
            }),
        }));
        const update = t.mock.method(db, 'update', () => {
            throw new Error('The video must not be updated.');
        });
        t.mock.method(globalThis, 'fetch', async () => new Response('Too Many Requests', { status: 429 }));

        await assert.rejects(checkVideo(video.id), /HTTP 429/);
        assert.equal(update.mock.callCount(), 0);
    });

    it('checks only videos that are not watched and have no English subtitles yet', () => {
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: null }), true);
        assert.equal(needsSubtitleCheck({ status: 'watching', englishSubtitles: false }), true);
        assert.equal(needsSubtitleCheck({ status: 'to-watch', englishSubtitles: true }), false);
        assert.equal(needsSubtitleCheck({ status: 'watched', englishSubtitles: false }), false);
        assert.equal(needsSubtitleCheck({ status: 'watched', englishSubtitles: null }), false);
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
        assert.equal(millisecondsUntilNextCheck(new Date(2026, 2, 28, 23, 0)), 6 * HOUR);
    });

    it('marks subtitles named in the title as available without sending a notification', async (t) => {
        const video = {
            id: 10,
            url: 'https://www.youtube.com/watch?v=HlfI9dUVdw8',
            title: 'Variety show episode 1 [ENG SUB]',
            channelName: 'Example Channel',
            englishSubtitles: null,
            subtitleCheckFailed: false,
            subtitleNotifiedAt: null,
        };
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [video] }),
            }),
        }));
        const updates: Array<Record<string, unknown>> = [];
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updates.push(values);
                return {
                    where: () => ({ returning: async () => [{ ...video, ...values }] }),
                };
            },
        }));
        const requestedUrls: string[] = [];
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            requestedUrls.push(String(input));
            // Burned-in subtitles are not listed as caption tracks.
            return new Response(
                'ytInitialPlayerResponse = {"videoDetails":{"title":"Variety show episode 1 [ENG SUB]"}};',
            );
        });

        const checkedVideo = await checkVideo(video.id);

        assert.equal(checkedVideo?.englishSubtitles, true);
        assert.equal(updates.length, 1);
        assert.equal(requestedUrls.length, 1);
        assert.ok(requestedUrls[0].startsWith('https://www.youtube.com/'));
    });
});
