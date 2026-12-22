import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { db } from './db/index.js';

function forbidExternalRequests(t: TestContext) {
    t.mock.method(globalThis, 'fetch', async () => {
        throw new Error('Health checks must not depend on external services.');
    });
}

describe('health check', () => {
    it('returns operational status when the database responds', async (t) => {
        forbidExternalRequests(t);

        const response = await app.request('/health');

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'operational');
        assert.deepEqual(body.checks, { api: 'ok', database: 'ok' });
    });

    it('returns degraded status when the database fails', async (t) => {
        forbidExternalRequests(t);
        // PGlite cannot go offline, so the outage is simulated.
        t.mock.method(db, 'execute', async () => {
            throw new Error('database unavailable');
        });

        const response = await app.request('/health');

        assert.equal(response.status, 503);
        const body = await response.json();
        assert.equal(body.status, 'degraded');
        assert.deepEqual(body.checks, { api: 'ok', database: 'error' });
    });

    it('names the commit the Docker image was built from', async (t) => {
        const previousCommit = process.env.APP_COMMIT;
        t.after(() => {
            if (previousCommit === undefined) {
                delete process.env.APP_COMMIT;
            } else {
                process.env.APP_COMMIT = previousCommit;
            }
        });

        process.env.APP_COMMIT = '928437d5';
        const built = await (await app.request('/health')).json();
        assert.equal(built.commit, '928437d5');

        delete process.env.APP_COMMIT;
        const development = await (await app.request('/health')).json();
        assert.equal(development.commit, null);
    });

    it('has no last backup before the PC reported one, and none while the database is down', async (t) => {
        const body = await (await app.request('/health')).json();
        assert.equal(body.lastBackupAt, null);

        t.mock.method(db, 'execute', async () => {
            throw new Error('database unavailable');
        });
        const degraded = await (await app.request('/health')).json();
        assert.equal(degraded.lastBackupAt, null);
    });
});
