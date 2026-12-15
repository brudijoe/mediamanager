import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPool } from './pool.js';

test('a lost database connection does not crash the backend', async (t) => {
    t.mock.method(console, 'error', () => {});
    // The pool connects only on the first query, so no database is needed here.
    const pool = createPool('postgres://localhost:5432/unused');
    t.after(() => pool.end());

    // Without an 'error' listener, Node turns this event into an uncaught exception.
    assert.doesNotThrow(() => {
        pool.emit('error', new Error('terminating connection'));
    });
});
