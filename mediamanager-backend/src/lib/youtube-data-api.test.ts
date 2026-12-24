import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setYouTubeApiKey } from '../testing/youtube-api-key.js';
import { fetchYouTubeDataApiChannelInfo, fetchYouTubeDataApiVideoInfo } from './youtube-data-api.js';

describe('YouTube Data API', () => {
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
            { id: null, name: 'tripleS official', thumbnailUrl: 'https://yt3.ggpht.com/medium' },
        );
        assert.equal(endpoint?.pathname, '/youtube/v3/channels');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet');
        assert.equal(endpoint?.searchParams.get('forHandle'), '@triplescosmos');
        assert.equal(endpoint?.searchParams.get('key'), 'test-api-key');
    });
});
