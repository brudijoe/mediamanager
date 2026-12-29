import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { trackPerformers } from './track-performers.js';

const artists = [{ id: 3, name: 'Yves' }, { id: 2, name: 'STAYC' }];
const yvesAlbum = { artistName: 'YVES', matchedArtistId: 3 };
const staycAlbum = { artistName: 'STAYC', matchedArtistId: 2 };

const yves = { artistId: 3, name: 'Yves' };
const stayc = { artistId: 2, name: 'STAYC' };
const akriila = { artistId: null, name: 'AKRIILA' };

describe('trackPerformers', () => {
    it("is the album's artist for a song without guests", () => {
        assert.deepEqual(trackPerformers('Polaroid', yvesAlbum, artists), [yves]);
    });

    it("is the name from YouTube Music when the album's artist is not saved", () => {
        assert.deepEqual(
            trackPerformers('Polaroid', { artistName: 'Unknown', matchedArtistId: null }, artists),
            [{ artistId: null, name: 'Unknown' }],
        );
    });

    it('understands feat., ft. and featuring, in round or square brackets', () => {
        for (const title of ['Too Much (feat. AKRIILA)', 'Song [ft. AKRIILA]', 'Song (Featuring AKRIILA)']) {
            assert.deepEqual(trackPerformers(title, yvesAlbum, artists), [yves, akriila]);
        }
    });

    it('splits several guests and finds the saved ones', () => {
        assert.deepEqual(
            trackPerformers('Song (feat. stayc & AKRIILA, Someone)', yvesAlbum, artists),
            [yves, stayc, akriila, { artistId: null, name: 'Someone' }],
        );
    });

    // Unit songs name members in brackets, which this does not read: only guests from outside.
    it('ignores other brackets in the title', () => {
        assert.deepEqual(trackPerformers('Find ( Sieun & Seeun & J )', staycAlbum, artists), [stayc]);
        assert.deepEqual(trackPerformers('Fifth (Remix)', staycAlbum, artists), [stayc]);
    });
});
