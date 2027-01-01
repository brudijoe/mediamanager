import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { averageRating, keywordRating } from './average-rating.js';

const rated = (ratings: Array<number | null>) => ratings.map((rating) => ({ rating }));

// The same examples as in the app's src/lib/average-rating.test.ts, so both round alike (ADR 0041).
describe('averageRating', () => {
    it('is null while nothing is rated', () => {
        assert.equal(averageRating([]), null);
        assert.equal(averageRating(rated([null, null])), null);
    });

    it('ignores unrated items', () => {
        assert.equal(averageRating(rated([8, null, 7])), 7.5);
    });

    it('rounds normally to one decimal', () => {
        assert.equal(averageRating(rated([7, 7, 8])), 7.3);
        assert.equal(averageRating(rated([7, 7, 8, 7, 8])), 7.4);
        // 11 × 7 + 9 × 8 = 149 → 149 / 20 = 7.45 → 7.5
        assert.equal(averageRating(rated([...Array(11).fill(7), ...Array(9).fill(8)])), 7.5);
    });
});

describe('keywordRating', () => {
    it('needs three rated videos', () => {
        assert.equal(keywordRating(rated([10, 10, null])), null);
        assert.equal(keywordRating(rated([10, 8, 7, null])), 8.3);
    });
});
