import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchSubcheckerVideoInfo } from './subchecker-video-info.js';

describe('Subchecker video lookup', () => {
    it('sends a lookup request to the configured Subchecker base URL', async (t) => {
        const previousBaseUrl = process.env.SUBCHECKER_BASE_URL;
        process.env.SUBCHECKER_BASE_URL = 'http://subchecker.test/';
        t.after(() => {
            if (previousBaseUrl === undefined) {
                delete process.env.SUBCHECKER_BASE_URL;
            } else {
                process.env.SUBCHECKER_BASE_URL = previousBaseUrl;
            }
        });

        let endpoint = '';
        let request: RequestInit | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            endpoint = String(input);
            request = init;
            return Response.json({
                title: 'Video title',
                channelName: 'Example Channel',
                englishSubtitles: true,
            });
        });

        const url = 'https://youtu.be/wfaL-baiNUo';
        assert.deepEqual(await fetchSubcheckerVideoInfo(url), {
            title: 'Video title',
            channelName: 'Example Channel',
            englishSubtitles: true,
        });
        assert.equal(endpoint, 'http://subchecker.test/links/lookup');
        assert.equal(request?.method, 'POST');
        assert.deepEqual(JSON.parse(String(request?.body)), { url });
    });
});
