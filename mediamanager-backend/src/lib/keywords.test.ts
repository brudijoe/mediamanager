import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeTaggedVideo } from '../testing/tagged-videos.js';
import { findKeywordUsage, findUnknownKeywords, normalizeKeywordName } from './keywords.js';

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

describe('findKeywordUsage', () => {
    const show = { artistId: null, inEntertainment: true };

    it('counts a video with the keyword on it or a highlight once, and every highlight', () => {
        const videos = [
            makeTaggedVideo({ id: 1, keywords: ['funny'], highlights: [{ id: 11, keywords: ['funny'], memberIds: [] }] }),
            makeTaggedVideo({
                id: 2,
                highlights: [{ id: 21, keywords: ['funny', 'sad'], memberIds: [] }, { id: 22, keywords: ['funny'], memberIds: [] }],
            }),
            makeTaggedVideo({ id: 3, keywords: ['sad'] }),
        ];

        assert.deepEqual(findKeywordUsage({ name: 'funny', groups: ['artists'] }, videos), {
            videoCount: 2, highlightCount: 3, usage: [{ group: 'artists', videoIds: [1, 2], highlightIds: [11, 21, 22], rating: null }],
        });
        assert.deepEqual(findKeywordUsage({ name: 'cool', groups: ['artists'] }, videos), {
            videoCount: 0, highlightCount: 0, usage: [{ group: 'artists', videoIds: [], highlightIds: [], rating: null }],
        });
    });

    it('counts a keyword of two groups only where it is used as this kind', () => {
        const usage = findKeywordUsage({ name: 'funny', groups: ['artists', 'entertainment-highlights'] }, [
            makeTaggedVideo({ id: 1, keywords: ['funny'] }),
            makeTaggedVideo({ ...show, id: 2, highlights: [{ id: 21, keywords: ['funny'], memberIds: [] }] }),
        ]);

        assert.deepEqual(usage, {
            videoCount: 2,
            highlightCount: 1,
            usage: [
                { group: 'artists', videoIds: [1], highlightIds: [], rating: null },
                { group: 'entertainment-highlights', videoIds: [2], highlightIds: [21], rating: null },
            ],
        });
    });

    it('also counts items that are no longer offered the keyword', () => {
        const { usage } = findKeywordUsage({ name: 'funny', groups: ['artists'] }, [
            makeTaggedVideo({ ...show, id: 2, keywords: ['funny'], highlights: [{ id: 21, keywords: ['funny'], memberIds: [] }] }),
        ]);

        assert.deepEqual(usage, [{ group: 'artists', videoIds: [2], highlightIds: [21], rating: null }]);
    });

    it('averages the seen videos of each kind', () => {
        const rated = (id: number, rating: number, status = 'watched') => makeTaggedVideo({ id, rating, status, keywords: ['funny'] });
        const { usage } = findKeywordUsage({ name: 'funny', groups: ['artists', 'topics'] }, [
            rated(1, 10), rated(2, 8), rated(3, 7, 'archived'),
            // Not seen yet, and used as a topic.
            rated(4, 1, 'watching'),
            { ...rated(5, 1), ...show },
        ]);

        assert.deepEqual(usage.map(({ group, rating }) => [group, rating]), [['artists', 8.3], ['topics', null]]);
    });
});

describe('findUnknownKeywords', () => {
    it('returns the keywords that do not exist', () => {
        assert.deepEqual(findUnknownKeywords(['funny', 'nope'], ['funny', 'sad']), ['nope']);
    });
});
