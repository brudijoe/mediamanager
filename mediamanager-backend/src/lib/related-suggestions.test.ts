import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { suggestRelatedVideoIds } from './related-suggestions.js';

type Video = Parameters<typeof suggestRelatedVideoIds>[0];

function video(id: number, title: string | null, overrides: Partial<Video> = {}): Video {
    return { id, title, channelId: 'UCSame', publishedAt: '2026-01-01', groupId: null, ...overrides };
}

describe('suggestRelatedVideoIds', () => {
    const episode = video(1, 'MD 만들라고 앉혀놨더니 QWER | 위기의 큐떱상사 EP1');

    it("finds the other episode by the name of the series, not by the channel's name or 'EP'", () => {
        const videos = [
            episode,
            video(2, '직장인들이 된 QWER | 위기의 큐떱상사 EP2'),
            video(3, 'QWER 최애의 아이들 EP8'),
            video(4, 'QWER Dance Practice'),
        ];

        assert.deepEqual(suggestRelatedVideoIds(episode, videos), [2]);
    });

    it('puts the title with the most words in common first', () => {
        const trip = video(1, 'Player | Retro Winter Trip #1');
        const videos = [
            trip,
            video(2, 'Player | Sauna Tour'),
            video(3, 'Player | Retro Winter Trip #2'),
            video(4, 'Dance'),
            video(5, 'Song'),
            video(6, null),
        ];

        assert.deepEqual(suggestRelatedVideoIds(trip, videos), [3, 2]);
    });

    it("suggests the closest in time when all words are the channel's name", () => {
        const ive = video(1, '1,2,3 IVE 4 EP.1', { publishedAt: '2024-01-01' });
        const videos = [
            ive,
            video(2, '1,2,3 IVE 2 EP.4', { publishedAt: '2022-07-04' }),
            video(3, '1,2,3 IVE 4 EP.3', { publishedAt: '2024-01-15' }),
            video(4, 'IVE', { publishedAt: null }),
        ];

        assert.deepEqual(suggestRelatedVideoIds(ive, videos), [3, 2, 4]);
    });

    it('suggests nothing without words in common once the video has a group', () => {
        const target = { ...episode, groupId: 7 };
        const videos = [
            target,
            video(2, '위기의 큐떱상사 EP2', { groupId: 7 }),
            video(3, 'QWER Dance Practice'),
            video(4, 'QWER Showcase'),
            video(5, 'QWER Vlog'),
        ];

        assert.deepEqual(suggestRelatedVideoIds(target, videos), []);
        assert.deepEqual(suggestRelatedVideoIds(target, [...videos, video(6, '위기의 큐떱상사 EP3')]), [6]);
    });

    it('leaves out other channels and videos of the same group', () => {
        const target = { ...episode, groupId: 7 };
        const videos = [
            target,
            video(2, '위기의 큐떱상사 EP2', { groupId: 7 }),
            video(3, '위기의 큐떱상사 EP3', { channelId: 'UCOther' }),
        ];

        assert.deepEqual(suggestRelatedVideoIds(target, videos), []);
        assert.deepEqual(suggestRelatedVideoIds({ ...target, channelId: null }, videos), []);
    });
});
