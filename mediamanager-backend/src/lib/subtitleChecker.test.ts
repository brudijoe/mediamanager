import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { db } from '../db/index.js';
import { checkLink } from './subtitleChecker.js';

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

        const link = {
            id: 8,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
            title: null,
            channelName: null,
            englishSubtitles: null,
            subtitleCheckFailed: true,
            subtitleNotifiedAt: null,
        };
        let storedLink: Record<string, unknown> = link;
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [storedLink] }),
            }),
        }));

        const updates: Array<Record<string, unknown>> = [];
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updates.push(values);
                const updatedLink = { ...storedLink, ...values };
                return {
                    where: () => ({
                        returning: async () => {
                            storedLink = updatedLink;
                            return [updatedLink];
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

        const checkedLink = await checkLink(link.id);

        assert.equal(checkedLink?.englishSubtitles, true);
        assert.equal(checkedLink?.subtitleCheckFailed, false);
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

        await checkLink(link.id);
        assert.equal(requests.length, 3);
        assert.ok(requests[2].url.startsWith('https://www.youtube.com/'));
    });

    it('marks a scheduled subtitle check as failed when YouTube is unavailable', async (t) => {
        const link = {
            id: 9,
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
        };
        t.mock.method(db, 'select', () => ({
            from: () => ({
                where: () => ({ limit: async () => [link] }),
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

        await assert.rejects(checkLink(link.id), /YouTube is unavailable/);
        assert.deepEqual(updatedValues, { subtitleCheckFailed: true });
    });

    it('marks subtitles named in the title as available without sending a notification', async (t) => {
        const link = {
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
                where: () => ({ limit: async () => [link] }),
            }),
        }));
        const updates: Array<Record<string, unknown>> = [];
        t.mock.method(db, 'update', () => ({
            set: (values: Record<string, unknown>) => {
                updates.push(values);
                return {
                    where: () => ({ returning: async () => [{ ...link, ...values }] }),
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

        const checkedLink = await checkLink(link.id);

        assert.equal(checkedLink?.englishSubtitles, true);
        assert.equal(updates.length, 1);
        assert.equal(requestedUrls.length, 1);
        assert.ok(requestedUrls[0].startsWith('https://www.youtube.com/'));
    });

    describe('whether the video can play on other sites', () => {
        // Runs checkLink for a link with the given stored value and returns what was saved.
        async function check(
            t: TestContext,
            storedValue: boolean | null,
            playerResponse: string,
        ) {
            const link = {
                id: 9,
                url: 'https://www.youtube.com/watch?v=8X2fwIA-BAI',
                title: 'Video title',
                channelName: 'Example Channel',
                englishSubtitles: false,
                subtitleCheckFailed: false,
                subtitleNotifiedAt: null,
                playableInEmbed: storedValue,
            };
            t.mock.method(db, 'select', () => ({
                from: () => ({
                    where: () => ({ limit: async () => [link] }),
                }),
            }));
            let updatedValues: Record<string, unknown> | undefined;
            t.mock.method(db, 'update', () => ({
                set: (values: Record<string, unknown>) => {
                    updatedValues = values;
                    return {
                        where: () => ({ returning: async () => [{ ...link, ...values }] }),
                    };
                },
            }));
            t.mock.method(globalThis, 'fetch', async () => new Response(
                `ytInitialPlayerResponse = ${playerResponse};`,
            ));

            await checkLink(link.id);
            return updatedValues?.playableInEmbed;
        }

        it('fills in the value for a link that was not checked yet', async (t) => {
            assert.equal(await check(t, null, '{"playabilityStatus":{"playableInEmbed":false}}'), false);
        });

        it('updates the value when the uploader changed the setting', async (t) => {
            assert.equal(await check(t, false, '{"playabilityStatus":{"playableInEmbed":true}}'), true);
        });

        it('keeps the known value when YouTube leaves the field out', async (t) => {
            assert.equal(await check(t, false, '{"videoDetails":{"title":"Video title"}}'), false);
        });
    });
});
