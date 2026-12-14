import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countKeywordUsage, findUnknownKeywords, normalizeKeywordName } from './keywords.js';

describe('normalizeKeywordName', () => {
    it('trims, lowercases and collapses spaces', () => {
        assert.equal(normalizeKeywordName('  Bickering  '), 'bickering');
        assert.equal(normalizeKeywordName('Inside   Joke'), 'inside joke');
    });

    it('rejects empty, too long and non-text values', () => {
        assert.equal(normalizeKeywordName('   '), null);
        assert.equal(normalizeKeywordName('a'.repeat(41)), null);
        assert.equal(normalizeKeywordName(42), null);
    });
});

describe('countKeywordUsage', () => {
    it('counts videos with the keyword on the video or a highlight, and highlights', () => {
        const usage = countKeywordUsage(
            ['funny', 'sad', 'cool'],
            [
                { id: 1, keywords: ['funny'] },
                { id: 2, keywords: [] },
                { id: 3, keywords: ['sad'] },
            ],
            [
                // Same video as the video keyword: counted once.
                { videoId: 1, keywords: ['funny'] },
                { videoId: 2, keywords: ['funny', 'sad'] },
                { videoId: 2, keywords: ['funny'] },
            ],
        );

        assert.deepEqual(usage.get('funny'), { videoCount: 2, highlightCount: 3 });
        assert.deepEqual(usage.get('sad'), { videoCount: 2, highlightCount: 1 });
        assert.deepEqual(usage.get('cool'), { videoCount: 0, highlightCount: 0 });
    });
});

describe('findUnknownKeywords', () => {
    it('returns the keywords that do not exist', () => {
        assert.deepEqual(findUnknownKeywords(['funny', 'nope'], ['funny', 'sad']), ['nope']);
    });
});
