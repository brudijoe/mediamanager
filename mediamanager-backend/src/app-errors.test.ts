import assert from 'node:assert/strict';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { db } from './db/index.js';
import { resetTestDatabase } from './testing/test-database.js';

beforeEach(resetTestDatabase);

/** The route fails with an error it does not handle itself. */
function failRoute(t: TestContext, message: string) {
    t.mock.method(db, 'select', () => {
        throw new Error(message);
    });
    return t.mock.method(console, 'error', () => {});
}

describe('unexpected errors', () => {
    it('answers 503 and logs the error while the database is down', async (t) => {
        const logged = failRoute(t, 'Connection terminated unexpectedly');
        // PGlite cannot go offline, so the outage is simulated.
        t.mock.method(db, 'execute', async () => {
            throw new Error('connection refused');
        });

        const response = await app.request('/keywords');

        assert.equal(response.status, 503);
        // The same `{ error }` shape as every other error, so the frontend can show it.
        assert.deepEqual(await response.json(), { error: 'The database is unavailable.' });
        assert.equal(logged.mock.callCount(), 1);
    });

    it('answers 500 and logs the error while the database works', async (t) => {
        const logged = failRoute(t, 'Cannot read properties of undefined');

        const response = await app.request('/keywords');

        assert.equal(response.status, 500);
        // The details stay in the log.
        assert.deepEqual(await response.json(), { error: 'Something went wrong on the server.' });
        assert.equal(logged.mock.callCount(), 1);
    });
});
