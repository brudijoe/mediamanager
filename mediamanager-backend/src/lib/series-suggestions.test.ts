import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { suggestSeries, suggestSeriesOfTitle } from './series-suggestions.js';

function titlesOf(channel: string): string[] {
    const file = new URL('./fixtures/subscribed-channel-videos.json', import.meta.url);
    const videosByChannel = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Array<{ title: string }>>;
    return videosByChannel[channel].map((video) => video.title);
}

function suggestedNames(titles: string[], chosenNames: string[] = []) {
    return suggestSeries(titles, chosenNames).map((suggestion) => suggestion.name);
}

describe('suggestSeries', () => {
    it('finds the series of real channels, the most frequent first', () => {
        assert.deepEqual(suggestSeries(titlesOf('tripleS'), []).slice(0, 3), [
            { name: 'SecretBase season2', videoCount: 7 },
            { name: 'SIGNAL', videoCount: 4 },
            { name: 'SSSnack', videoCount: 2 },
        ]);
        const nmixx = suggestedNames(titlesOf('NMIXX'));
        for (const name of ['Day MIXX', 'PICK NMIXX', 'Recording MIXX', 'MIXX Log']) {
            assert.ok(nmixx.includes(name), name);
        }
    });

    it('leaves out the series that already have a rule', () => {
        assert.ok(!suggestedNames(titlesOf('tripleS'), ['signal']).includes('SIGNAL'));
    });

    it('ignores dates, parts that appear once and those in most titles', () => {
        assert.deepEqual(suggestedNames([
            'First | tripleS | Log EP.1 | 261224',
            'Second | tripleS | Log EP.2 | 261224',
            'Third | tripleS | Live',
            'Fourth | tripleS',
        ]), ['Log']);
    });
});

describe('suggestSeriesOfTitle', () => {
    const titles = titlesOf('tripleS');

    it('starts with the part that repeats in the titles of the channel', () => {
        const title = titles.find((item) => item.includes('SIGNAL'))!;
        assert.deepEqual(suggestSeriesOfTitle(title, titles)[0], { name: 'SIGNAL', videoCount: 4 });
    });

    it('starts with the last part when none repeats, without its episode', () => {
        const title = 'Merry tripleS | 2판4판 (Ep.2)';
        assert.deepEqual(
            suggestSeriesOfTitle(title, [title, 'Teaser']).map((suggestion) => suggestion.name),
            ['2판4판', 'Merry tripleS'],
        );
    });

    it('ends with a part that most titles have, e.g. the name of the group', () => {
        const channelTitles = ['One | Log EP.1 | tripleS', 'Two | Log EP.2 | tripleS', 'Three | tripleS', 'Four | tripleS'];
        assert.deepEqual(
            suggestSeriesOfTitle(channelTitles[0], channelTitles).map((suggestion) => suggestion.name),
            ['Log', 'One', 'tripleS'],
        );
    });

    it('suggests nothing for a title with only one part', () => {
        assert.deepEqual(suggestSeriesOfTitle('[ENG] 나랑 데이트 할래요?', titles), []);
    });
});
