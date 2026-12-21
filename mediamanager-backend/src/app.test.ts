import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { db } from './db/index.js';
import app, { MAX_BODY_BYTES, MAX_PICTURE_BODY_BYTES } from './app.js';
import { MAX_KEYWORDS_PER_ITEM, MAX_MEMBERS_PER_ITEM } from './videos.js';
import { MAX_KEYWORD_LENGTH } from './lib/keywords.js';
import { MAX_URL_LENGTH } from './lib/validation.js';
import { getYouTubeTimestampSeconds, getYouTubeVideoId } from './lib/youtube.js';
import { fetchYouTubeDataApiChannelInfo, fetchYouTubeDataApiVideoInfo } from './lib/youtube-data-api.js';
import { fetchYouTubeVideoInfo } from './lib/youtube-video-info.js';

// Sets or removes the YouTube Data API key for one test, so tests never depend
// on a key that happens to be exported in the developer's shell.
function setYouTubeApiKey(t: TestContext, value: string | undefined) {
    const previousApiKey = process.env.YOUTUBE_API_KEY;
    if (value === undefined) {
        delete process.env.YOUTUBE_API_KEY;
    } else {
        process.env.YOUTUBE_API_KEY = value;
    }
    t.after(() => {
        if (previousApiKey === undefined) {
            delete process.env.YOUTUBE_API_KEY;
        } else {
            process.env.YOUTUBE_API_KEY = previousApiKey;
        }
    });
}

describe('YouTube helpers', () => {
    it('fetches public video metadata through the YouTube Data API', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        let endpoint: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            endpoint = new URL(String(input));
            return Response.json({
                items: [{
                    snippet: {
                        title: 'Video title',
                        channelTitle: 'Example Channel',
                        channelId: 'UCExampleChannelId',
                        publishedAt: '2026-11-30T12:34:56Z',
                    },
                    contentDetails: { duration: 'PT26M33S' },
                }],
            });
        });

        assert.deepEqual(
            await fetchYouTubeDataApiVideoInfo('https://www.youtube.com/watch?v=wfaL-baiNUo'),
            {
                title: 'Video title',
                channelName: 'Example Channel',
                channelId: 'UCExampleChannelId',
                publishedAt: '2026-11-30',
                durationSeconds: 1593,
            },
        );
        assert.equal(endpoint?.origin, 'https://www.googleapis.com');
        assert.equal(endpoint?.pathname, '/youtube/v3/videos');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet,contentDetails');
        assert.equal(endpoint?.searchParams.get('id'), 'wfaL-baiNUo');
        assert.equal(endpoint?.searchParams.get('key'), 'test-api-key');
    });

    it('skips the YouTube Data API when no key is configured', async (t) => {
        setYouTubeApiKey(t, undefined);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('The API must not be called without a key.');
        });

        assert.equal(
            await fetchYouTubeDataApiVideoInfo('https://www.youtube.com/watch?v=wfaL-baiNUo'),
            null,
        );
    });

    it('fetches the name and thumbnail of a channel by YouTube handle through the Data API', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        let endpoint: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            endpoint = new URL(String(input));
            return Response.json({ items: [{ snippet: {
                title: 'tripleS official',
                thumbnails: {
                    default: { url: 'https://yt3.ggpht.com/small' },
                    medium: { url: 'https://yt3.ggpht.com/medium' },
                },
            } }] });
        });

        assert.deepEqual(
            await fetchYouTubeDataApiChannelInfo('https://www.youtube.com/@triplescosmos/videos'),
            { name: 'tripleS official', thumbnailUrl: 'https://yt3.ggpht.com/medium' },
        );
        assert.equal(endpoint?.pathname, '/youtube/v3/channels');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet');
        assert.equal(endpoint?.searchParams.get('forHandle'), '@triplescosmos');
        assert.equal(endpoint?.searchParams.get('key'), 'test-api-key');
    });

    it('recognizes common YouTube video URLs', () => {
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://youtu.be/wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=F4hDOZJ3Q2s'), 'F4hDOZJ3Q2s');
        assert.equal(getYouTubeVideoId('https://example.com/video'), null);
    });

    it('extracts timestamps from YouTube URLs', () => {
        assert.equal(
            getYouTubeTimestampSeconds('https://www.youtube.com/watch?v=wfaL-baiNUo&t=2283s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtu.be/wfaL-baiNUo?t=38m3s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo#t=1h2m5s'),
            3725,
        );
        assert.equal(getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo&t=bad'), null);
    });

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

describe('Error handling', () => {
    it('answers an unexpected database error with 503 and logs it', async (t) => {
        t.mock.method(db, 'select', () => {
            throw new Error('connection refused');
        });
        const logged = t.mock.method(console, 'error', () => {});

        const response = await app.request('/keywords');

        assert.equal(response.status, 503);
        // The same `{ error }` shape as every other error, so the frontend can show it.
        assert.deepEqual(await response.json(), { error: 'The database is unavailable.' });
        assert.equal(logged.mock.callCount(), 1);
    });

    it('answers a body that is not valid JSON with 400 and an error message', async () => {
        const response = await app.request('/keywords', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{ not json',
        });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Malformed JSON in request body' });
    });
});

describe('Request limits', () => {
    // Every database call fails the test: input over a limit must be rejected before it.
    function forbidDatabase(t: TestContext) {
        for (const method of ['select', 'insert', 'update', 'delete', 'transaction'] as const) {
            t.mock.method(db, method, () => {
                throw new Error(`db.${method} must not be called for input over a limit.`);
            });
        }
    }

    function jsonRequest(method: string, body: unknown) {
        return {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        };
    }

    const validVideoDetails = {
        description: 'A description',
        publishedAt: null,
        rating: null,
        skipped: false,
        status: 'to-watch',
        artistId: null,
        isCollaboration: false,
        memberIds: [],
        keywords: [],
    };

    const validHighlight = {
        description: 'A highlight',
        positionSeconds: 30,
        endSeconds: null,
        rating: null,
        memberIds: [],
        keywords: [],
    };

    // ids 1, 2, 3, …: unique, so only the count is over the limit.
    function idsUpTo(count: number) {
        return Array.from({ length: count }, (_, index) => index + 1);
    }

    function keywordsUpTo(count: number) {
        return Array.from({ length: count }, (_, index) => `keyword ${index + 1}`);
    }

    it('answers a body larger than the limit with 413', async (t) => {
        forbidDatabase(t);

        const response = await app.request('/videos/8', jsonRequest('PATCH', {
            ...validVideoDetails,
            description: 'a'.repeat(MAX_BODY_BYTES),
        }));

        assert.equal(response.status, 413);
        assert.deepEqual(await response.json(), { error: 'The request is too large.' });
    });

    it('answers a highlight picture larger than its own limit with 413', async (t) => {
        forbidDatabase(t);

        const response = await app.request('/videos/8/highlights/3/image', jsonRequest('PUT', {
            image: 'a'.repeat(MAX_PICTURE_BODY_BYTES),
        }));

        assert.equal(response.status, 413);
    });

    it('rejects a video URL longer than the limit', async (t) => {
        forbidDatabase(t);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('YouTube must not be called for input over a limit.');
        });
        const url = 'https://www.youtube.com/watch?v=wfaL-baiNUo&x=';
        const longUrl = url + 'a'.repeat(MAX_URL_LENGTH - url.length + 1);

        const response = await app.request('/videos', jsonRequest('POST', { url: longUrl }));

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Please provide a valid YouTube video URL.' });
    });

    it('rejects video details with too many members or keywords', async (t) => {
        forbidDatabase(t);

        for (const details of [
            { memberIds: idsUpTo(MAX_MEMBERS_PER_ITEM + 1) },
            { keywords: keywordsUpTo(MAX_KEYWORDS_PER_ITEM + 1) },
            { keywords: ['a'.repeat(MAX_KEYWORD_LENGTH + 1)] },
        ]) {
            const response = await app.request('/videos/8', jsonRequest('PATCH', { ...validVideoDetails, ...details }));
            assert.equal(response.status, 400, JSON.stringify(details).slice(0, 80));
        }
    });

    it('rejects a highlight with too many members or keywords', async (t) => {
        forbidDatabase(t);

        for (const highlight of [
            { memberIds: idsUpTo(MAX_MEMBERS_PER_ITEM + 1) },
            { keywords: keywordsUpTo(MAX_KEYWORDS_PER_ITEM + 1) },
            { description: 'a'.repeat(5001) },
        ]) {
            const response = await app.request('/videos/8/highlights', jsonRequest('POST', { ...validHighlight, ...highlight }));
            assert.equal(response.status, 400, JSON.stringify(highlight).slice(0, 80));
        }
    });
});
