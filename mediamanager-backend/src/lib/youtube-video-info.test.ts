import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchYouTubeVideoInfo } from './youtube-video-info.js';

describe('YouTube video page', () => {
    it('extracts the publication date from YouTube player metadata', async (t) => {
        const player = {
            videoDetails: {
                title: 'Video title',
                author: 'Example Channel',
                channelId: 'UCExampleChannelId',
                lengthSeconds: '1593',
            },
            microformat: {
                playerMicroformatRenderer: {
                    publishDate: '2026-11-30',
                    uploadDate: '2026-11-29',
                },
            },
            captions: {
                playerCaptionsTracklistRenderer: {
                    captionTracks: [
                        { languageCode: 'en', vssId: '.en' },
                        { languageCode: 'en', vssId: 'a.en' },
                    ],
                },
            },
        };
        let request: RequestInit | undefined;
        t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
            request = init;
            return new Response(
                `ytInitialPlayerResponse = ${JSON.stringify(player)};`,
                { status: 200 },
            );
        });

        assert.deepEqual(
            await fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo'),
            {
                title: 'Video title',
                channelName: 'Example Channel',
                channelId: 'UCExampleChannelId',
                publishedAt: '2026-11-30',
                durationSeconds: 1593,
                englishSubtitles: true,
            },
        );
        assert.match(new Headers(request?.headers).get('user-agent') ?? '', /^Mozilla\/5\.0/);
    });

    it('does not count auto-generated English subtitles as available', async (t) => {
        const player = {
            captions: {
                playerCaptionsTracklistRenderer: {
                    captionTracks: [{ languageCode: 'en', vssId: 'a.en' }],
                },
            },
        };
        t.mock.method(globalThis, 'fetch', async () => new Response(
            `ytInitialPlayerResponse = ${JSON.stringify(player)};`,
            { status: 200 },
        ));

        assert.equal(
            (await fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo')).englishSubtitles,
            false,
        );
    });

    it('names the HTTP status when YouTube refuses the video page', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => new Response('Too Many Requests', { status: 429 }));

        await assert.rejects(
            fetchYouTubeVideoInfo('https://youtube.com/watch?v=wfaL-baiNUo'),
            { message: 'Could not load the YouTube video (HTTP 429).' },
        );
    });
});
