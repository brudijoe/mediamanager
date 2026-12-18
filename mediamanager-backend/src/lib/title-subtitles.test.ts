import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasEnglishSubtitlesInTitle, needsSubtitles } from './title-subtitles.js';

describe('hasEnglishSubtitlesInTitle', () => {
    const englishTitles = [
        'Episode 1 [ENG SUB]',
        'Episode 1 (ENG SUB)',
        'Episode 1 [ENG]',
        'Episode 1 (ENG)',
        'Episode 1 EN',
        'Episode 1 (EN)',
        'Episode 1 [EN]',
        'Episode 1 [ENG/JPN]',
        'Episode 1 | EN JP |',
        'Episode 1 (ENG/JPN)',
        'Episode 1 [Eng Sub]',
        '[English Subtitles] Episode 1',
        'Show | Episode 1 (ENG)',
        '[ENG SUB] tripleS Cosmo Live',
        'tripleS (ENG) Cosmo Live',
        'EN | tripleS Cosmo Live',
    ];
    for (const title of englishTitles) {
        it(`detects "${title}"`, () => {
            assert.equal(hasEnglishSubtitlesInTitle(title), true);
        });
    }

    const otherTitles = [
        'Episode 1 (SUB)',
        'Episode 1 [SUB]',
        'Episode 1 [sub]',
        'Concierto en vivo',
        'OPEN the door',
        'Episode 1 | Show',
        '',
    ];
    for (const title of otherTitles) {
        it(`ignores "${title}"`, () => {
            assert.equal(hasEnglishSubtitlesInTitle(title), false);
        });
    }

    it('ignores a missing title', () => {
        assert.equal(hasEnglishSubtitlesInTitle(null), false);
    });
});

describe('needsSubtitles', () => {
    const koreanTitles = [
        'MBCkpop [#직캠보고서🔍] #tripleS_Aura #트리플에스 음중 사전녹화 비하인드⏯️',
        '[Eng] 이선민과 김채연의 하체 뿌수기',
        'tripleS (트리플에스) Cosmo Live',
    ];
    for (const title of koreanTitles) {
        it(`needs subtitles for "${title}"`, () => {
            assert.equal(needsSubtitles(title), true);
        });
    }

    const otherTitles = [
        'Austin Archives, A Town Called Panic (Full Movie)',
        'tripleS Cosmo Live',
        'トリプルエス 公式',
    ];
    for (const title of otherTitles) {
        it(`needs no subtitles for "${title}"`, () => {
            assert.equal(needsSubtitles(title), false);
        });
    }

    it('keeps checking while the title is unknown', () => {
        assert.equal(needsSubtitles(null), true);
        assert.equal(needsSubtitles(''), true);
    });
});
