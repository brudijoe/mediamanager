import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeTaggedVideo } from '../testing/tagged-videos.js';
import type { KeywordGroup } from './keywords.js';
import { countKeywords, findMemberInsights } from './video-insights.js';

const allKeywords: Array<{ name: string; groups: KeywordGroup[] }> = [
    { name: 'funny', groups: ['artists', 'entertainment-highlights'] },
    { name: 'sad', groups: ['artists'] },
    { name: 'cute', groups: ['artists'] },
    { name: 'games', groups: ['topics'] },
    { name: 'plot twist', groups: ['entertainment-highlights'] },
];

describe('countKeywords', () => {
    it('counts a video once per keyword, most frequent first and ties by name', () => {
        const keywords = countKeywords([
            makeTaggedVideo({ id: 1, keywords: ['sad', 'funny'], highlights: [{ id: 11, keywords: ['funny'], memberIds: [] }] }),
            makeTaggedVideo({ id: 2, highlights: [{ id: 21, keywords: ['funny'], memberIds: [] }] }),
            makeTaggedVideo({ id: 3, keywords: ['cute'] }),
        ], allKeywords);

        assert.deepEqual(keywords.map(({ name, videoCount }) => [name, videoCount]), [['funny', 2], ['cute', 1], ['sad', 1]]);
    });

    it('averages the ratings once three videos are rated', () => {
        const keywords = countKeywords([
            makeTaggedVideo({ id: 1, rating: 10, keywords: ['funny', 'sad'] }),
            makeTaggedVideo({ id: 2, rating: 8, keywords: ['funny', 'sad'] }),
            makeTaggedVideo({ id: 3, rating: 7, keywords: ['funny'] }),
        ], allKeywords);

        assert.deepEqual(keywords, [
            { name: 'funny', videoCount: 3, rating: 8.3 },
            { name: 'sad', videoCount: 2, rating: null },
        ]);
    });

    it('leaves out the topics and moments of a show', () => {
        const keywords = countKeywords([
            makeTaggedVideo({
                inEntertainment: true,
                keywords: ['games', 'sad'],
                highlights: [{ id: 11, keywords: ['plot twist', 'funny', 'cute'], memberIds: [] }],
            }),
        ], allKeywords);

        assert.deepEqual(keywords.map(({ name }) => name), ['cute', 'sad']);
    });
});

describe('findMemberInsights', () => {
    it('counts videos tagged on the video or on a highlight, and only the own highlights', () => {
        const insights = findMemberInsights(1, [
            // Tagged on the video, no highlights.
            makeTaggedVideo({ id: 1, memberIds: [1], keywords: ['sad'] }),
            // Only on one of two highlights, in a video of another artist that is not watched yet.
            makeTaggedVideo({
                id: 2,
                artistId: 2,
                status: 'watching',
                highlights: [{ id: 21, keywords: ['funny'], memberIds: [1] }, { id: 22, keywords: ['cute'], memberIds: [2] }],
            }),
            // On the video and on two highlights: still one video.
            makeTaggedVideo({
                id: 3,
                memberIds: [1],
                highlights: [{ id: 31, keywords: ['funny'], memberIds: [1] }, { id: 32, keywords: ['funny'], memberIds: [1, 2] }],
            }),
            // Not in it at all.
            makeTaggedVideo({ id: 4, memberIds: [2], keywords: ['sad'] }),
        ], allKeywords);

        assert.deepEqual(insights, {
            videoCount: 3,
            highlightCount: 3,
            keywords: [{ name: 'funny', videoCount: 2 }, { name: 'sad', videoCount: 1 }],
        });
    });

    it('is empty for a member in no video', () => {
        assert.deepEqual(findMemberInsights(1, [], allKeywords), { videoCount: 0, highlightCount: 0, keywords: [] });
    });
});
