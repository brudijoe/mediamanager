import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasEnglishSubtitlesInTitle } from './title-subtitles.js';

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
