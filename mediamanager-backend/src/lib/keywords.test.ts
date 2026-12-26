import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
    const artistVideo = { hasArtist: true, inEntertainment: false };
    const show = { hasArtist: false, inEntertainment: true };

    it('counts a video with the keyword on it or a highlight once, and every highlight', () => {
        const videos = [
            { ...artistVideo, id: 1, keywords: ['funny'], highlights: [{ id: 11, keywords: ['funny'] }] },
            { ...artistVideo, id: 2, keywords: [], highlights: [{ id: 21, keywords: ['funny', 'sad'] }, { id: 22, keywords: ['funny'] }] },
            { ...artistVideo, id: 3, keywords: ['sad'], highlights: [] },
        ];

        assert.deepEqual(findKeywordUsage({ name: 'funny', groups: ['artists'] }, videos), {
            videoCount: 2, highlightCount: 3, usage: [{ group: 'artists', videoIds: [1, 2], highlightIds: [11, 21, 22] }],
        });
        assert.deepEqual(findKeywordUsage({ name: 'cool', groups: ['artists'] }, videos), {
            videoCount: 0, highlightCount: 0, usage: [{ group: 'artists', videoIds: [], highlightIds: [] }],
        });
    });

    it('counts a keyword of two groups only where it is used as this kind', () => {
        const usage = findKeywordUsage({ name: 'funny', groups: ['artists', 'entertainment-highlights'] }, [
            { ...artistVideo, id: 1, keywords: ['funny'], highlights: [] },
            { ...show, id: 2, keywords: [], highlights: [{ id: 21, keywords: ['funny'] }] },
        ]);

        assert.deepEqual(usage, {
            videoCount: 2,
            highlightCount: 1,
            usage: [
                { group: 'artists', videoIds: [1], highlightIds: [] },
                { group: 'entertainment-highlights', videoIds: [2], highlightIds: [21] },
            ],
        });
    });

    it('also counts items that are no longer offered the keyword', () => {
        const { usage } = findKeywordUsage({ name: 'funny', groups: ['artists'] }, [
            { ...show, id: 2, keywords: ['funny'], highlights: [{ id: 21, keywords: ['funny'] }] },
        ]);

        assert.deepEqual(usage, [{ group: 'artists', videoIds: [2], highlightIds: [21] }]);
    });
});

describe('findUnknownKeywords', () => {
    it('returns the keywords that do not exist', () => {
        assert.deepEqual(findUnknownKeywords(['funny', 'nope'], ['funny', 'sad']), ['nope']);
    });
});
