import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSeen, lastWatchedAt } from './seen-videos.js';

describe('isSeen', () => {
    it('counts watched and archived videos', () => {
        assert.deepEqual(['to-watch', 'watching', 'watched', 'archived'].map(isSeen), [false, false, true, true]);
    });
});

describe('lastWatchedAt', () => {
    const watchedAt = new Date('2026-03-01T12:00:00.000Z');
    const rewatches = [
        { watchedAt: new Date('2026-05-01T12:00:00.000Z') },
        { watchedAt: new Date('2026-12-24T12:00:00.000Z') },
    ];

    it('finds the last time', () => {
        assert.equal(lastWatchedAt({ status: 'watched', watchedAt }, rewatches), rewatches[1].watchedAt);
        assert.equal(lastWatchedAt({ status: 'archived', watchedAt }, []), watchedAt);
        assert.equal(lastWatchedAt({ status: 'watched', watchedAt: null }, []), null);
    });

    it('finds none for a video that is open', () => {
        assert.equal(lastWatchedAt({ status: 'to-watch', watchedAt }, rewatches), null);
    });
});
