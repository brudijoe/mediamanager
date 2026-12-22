import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Hono } from 'hono';
import { z } from 'zod';
import { idParams, jsonBody } from './validation.js';

// A tiny app with one route, so the middleware is tested on its own.
const app = new Hono().post(
    '/',
    jsonBody(z.object({ name: z.string().trim().min(1) }), 'Please provide a name.'),
    (context) => context.json(context.req.valid('json')),
);

function post(body: unknown) {
    return app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

describe('jsonBody', () => {
    it('answers invalid input with the error shape the frontend shows', async () => {
        const response = await post({ name: '   ' });

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { error: 'Please provide a name.' });
    });

    it('passes the checked and cleaned up data to the route', async () => {
        const response = await post({ name: ' tripleS ', unknownField: true });

        assert.equal(response.status, 200);
        // Trimmed by the schema; fields the schema does not know are dropped.
        assert.deepEqual(await response.json(), { name: 'tripleS' });
    });
});

describe('idParams', () => {
    const idApp = new Hono().get(
        '/videos/:id/highlights/:highlightId',
        idParams(['id', 'highlightId'], 'Highlight not found.'),
        (context) => context.json(context.req.valid('param')),
    );

    it('passes the ids as numbers', async () => {
        const response = await idApp.request('/videos/12/highlights/3');

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { id: 12, highlightId: 3 });
    });

    it('answers an id that cannot exist like an unknown one', async () => {
        for (const path of ['/videos/abc/highlights/3', '/videos/12/highlights/0', '/videos/1.5/highlights/3']) {
            const response = await idApp.request(path);

            assert.equal(response.status, 404, path);
            assert.deepEqual(await response.json(), { error: 'Highlight not found.' });
        }
    });
});
