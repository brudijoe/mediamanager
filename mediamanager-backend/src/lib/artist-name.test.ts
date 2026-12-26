import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findByArtistName } from './artist-name.js';

describe('findByArtistName', () => {
    const artists = [{ id: 1, name: 'Yves' }, { id: 2, name: 'IZ*ONE' }, { id: 3, name: 'ROSÉ' }, { id: 4, name: '아이유' }, { id: 5, name: '!!!' }];

    it('ignores case, accents and symbols', () => {
        assert.equal(findByArtistName(artists, 'YVES')?.id, 1);
        assert.equal(findByArtistName(artists, 'IZ ONE')?.id, 2);
        assert.equal(findByArtistName(artists, 'Rosé')?.id, 3);
        assert.equal(findByArtistName(artists, '아이유')?.id, 4);
    });

    it('finds nothing for another name', () => {
        assert.equal(findByArtistName(artists, 'IZONE'), undefined);
        assert.equal(findByArtistName(artists, '???'), undefined);
    });
});
