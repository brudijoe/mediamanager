import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { Hono } from 'hono';
import app from '../app.js';
import { rateLimit } from './rate-limit.js';

function createLimitedApp() {
    const limitedApp = new Hono();
    limitedApp.post('/', rateLimit({ limit: 2, windowMs: 60_000, message: 'Slow down.' }), (context) => context.text('ok'));
    return limitedApp;
}

// Fake clock, so the test does not have to wait a real minute.
function useFakeClock(t: TestContext) {
    t.mock.timers.enable({ apis: ['Date'], now: 0 });
}

describe('rateLimit', () => {
    it('answers 429 with Retry-After once the limit is reached', async (t) => {
        useFakeClock(t);
        const limitedApp = createLimitedApp();

        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 200);
        t.mock.timers.tick(10_000);
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 200);

        const response = await limitedApp.request('/', { method: 'POST' });
        assert.equal(response.status, 429);
        // The first request leaves the window 60 s after it was made, 50 s from now.
        assert.equal(response.headers.get('Retry-After'), '50');
        assert.deepEqual(await response.json(), { error: 'Slow down.' });
    });

    it('allows a request again as soon as the oldest one leaves the window', async (t) => {
        useFakeClock(t);
        const limitedApp = createLimitedApp();

        await limitedApp.request('/', { method: 'POST' });
        t.mock.timers.tick(10_000);
        await limitedApp.request('/', { method: 'POST' });

        t.mock.timers.tick(49_999);
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 429);

        t.mock.timers.tick(1);
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 200);
        // The second request is still in the window, so the limit is reached again.
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 429);
    });

    it('does not count rejected requests', async (t) => {
        useFakeClock(t);
        const limitedApp = createLimitedApp();

        await limitedApp.request('/', { method: 'POST' });
        await limitedApp.request('/', { method: 'POST' });
        for (let attempt = 0; attempt < 5; attempt++) {
            await limitedApp.request('/', { method: 'POST' });
        }

        // Only the two allowed requests fill the window, so one minute later all is free again.
        t.mock.timers.tick(60_000);
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 200);
        assert.equal((await limitedApp.request('/', { method: 'POST' })).status, 200);
    });
});

// Runs in its own test file (and so its own process), because it uses up the
// app-wide YouTube budget that the route tests rely on.
describe('YouTube rate limit in the app', () => {
    it('shares one budget of 30 requests per minute across the YouTube routes', async (t) => {
        useFakeClock(t);
        const invalidLink = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://example.com/video' }),
        };

        // Invalid links are answered without calling YouTube, but still count.
        for (let request = 0; request < 30; request++) {
            assert.equal((await app.request('/videos', invalidLink)).status, 400);
        }

        const videoResponse = await app.request('/videos', invalidLink);
        assert.equal(videoResponse.status, 429);
        assert.deepEqual(await videoResponse.json(), {
            error: 'Too many requests to YouTube. Please wait a minute and try again.',
        });

        // The other YouTube routes share the same budget.
        assert.equal((await app.request('/albums', { ...invalidLink })).status, 429);
        assert.equal((await app.request('/videos/1/refresh', { method: 'POST' })).status, 429);
        assert.equal((await app.request('/artists/1/discography')).status, 429);
    });
});
