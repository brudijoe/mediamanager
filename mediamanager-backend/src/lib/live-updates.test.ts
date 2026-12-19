import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Hono } from 'hono';
import { announceChanges, subscribeToChanges } from './live-updates.js';

function createApp() {
    const app = new Hono();
    app.use('*', announceChanges);
    app.get('/items', (context) => context.json({ items: [] }));
    app.post('/items', (context) => context.json({ id: 1 }, 201));
    app.patch('/items/1', (context) => context.json({ id: 1 }));
    app.delete('/items/1', (context) => context.body(null, 204));
    app.post('/invalid', (context) => context.json({ error: 'Invalid.' }, 400));
    app.delete('/items/2', (context) => context.json({ error: 'Not found.' }, 404));
    return app;
}

async function countChanges(request: () => Promise<Response>): Promise<number> {
    let changes = 0;
    const unsubscribe = subscribeToChanges(() => {
        changes += 1;
    });
    try {
        await request();
    } finally {
        unsubscribe();
    }
    return changes;
}

describe('announceChanges', () => {
    it('tells every listener after a successful POST, PATCH or DELETE', async () => {
        const app = createApp();

        assert.equal(await countChanges(() => app.request('/items', { method: 'POST' })), 1);
        assert.equal(await countChanges(() => app.request('/items/1', { method: 'PATCH' })), 1);
        assert.equal(await countChanges(() => app.request('/items/1', { method: 'DELETE' })), 1);
    });

    it('stays quiet for reads and for failed changes', async () => {
        const app = createApp();

        assert.equal(await countChanges(() => app.request('/items')), 0);
        assert.equal(await countChanges(() => app.request('/invalid', { method: 'POST' })), 0);
        assert.equal(await countChanges(() => app.request('/items/2', { method: 'DELETE' })), 0);
    });

    it('stops calling a listener after it unsubscribed', async () => {
        const app = createApp();
        let changes = 0;
        const unsubscribe = subscribeToChanges(() => {
            changes += 1;
        });

        await app.request('/items', { method: 'POST' });
        unsubscribe();
        await app.request('/items', { method: 'POST' });

        assert.equal(changes, 1);
    });
});
