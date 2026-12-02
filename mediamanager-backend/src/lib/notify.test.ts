import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sendNotification } from './notify.js';

describe('ntfy notifications', () => {
    it('sends the video details to the configured topic', async (t) => {
        const previousTopic = process.env.NTFY_TOPIC;
        const previousServer = process.env.NTFY_SERVER;
        process.env.NTFY_TOPIC = 'test-topic';
        process.env.NTFY_SERVER = 'https://ntfy.example/';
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

        let endpoint = '';
        let request: RequestInit | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            endpoint = String(input);
            request = init;
            return new Response(null, { status: 200 });
        });

        await sendNotification({
            title: 'Video title',
            channelName: 'Example Channel',
            url: 'https://www.youtube.com/watch?v=wfaL-baiNUo',
        });

        assert.equal(endpoint, 'https://ntfy.example/test-topic');
        assert.equal(new Headers(request?.headers).get('Title'), 'English subtitles available');
        assert.equal(
            request?.body,
            'Example Channel\nVideo title\nhttps://www.youtube.com/watch?v=wfaL-baiNUo',
        );
    });
});
