import assert from 'node:assert/strict';
import { test } from 'node:test';
import { db } from './index.js';

test('a lost database connection does not crash the backend', () => {
    // Without an 'error' listener, Node turns this event into an uncaught exception.
    assert.doesNotThrow(() => {
        db.$client.emit('error', new Error('terminating connection'));
    });
});
