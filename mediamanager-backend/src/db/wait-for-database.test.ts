import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { waitForDatabase } from './wait-for-database.js';

// Answers "not reachable" for the given number of checks, then "reachable".
function reachableAfter(failedChecks: number) {
    let checks = 0;
    return async () => {
        checks += 1;
        return checks > failedChecks;
    };
}

describe('waitForDatabase', () => {
    it('returns at once and logs nothing when the database is reachable', async () => {
        const messages: string[] = [];
        let delays = 0;

        await waitForDatabase({
            isReachable: reachableAfter(0),
            delay: async () => { delays += 1; },
            log: (message) => messages.push(message),
        });

        assert.equal(delays, 0);
        assert.deepEqual(messages, []);
    });

    it('keeps retrying until the database is reachable and logs the wait only once', async () => {
        const messages: string[] = [];
        let delays = 0;

        await waitForDatabase({
            isReachable: reachableAfter(3),
            delay: async () => { delays += 1; },
            log: (message) => messages.push(message),
        });

        assert.equal(delays, 3);
        assert.equal(messages.length, 2);
        assert.match(messages[0], /not reachable yet/);
        assert.equal(messages[1], 'Database is reachable.');
    });
});
