import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import { asc } from 'drizzle-orm';
import { albumsTable, albumTracksTable } from '../db/schema.js';
import { resetTestDatabase, testDb } from '../testing/test-database.js';
import { backfillMusicVideos } from './music-video-backfill.js';

beforeEach(resetTestDatabase);

// tripleS – <LOVE&POP> pt.1: only "Baby Flower" (6q8UMVXhXsE) has a music video.
const ALBUM_BROWSE_ID = 'MPREb_WeIqZ7U4ro3';

function loadFixture(name: string): unknown {
    const file = new URL(`./fixtures/youtube-music/${name}.json`, import.meta.url);
    return JSON.parse(readFileSync(file, 'utf-8'));
}

// Answers the album page with the fixture and returns the requested IDs.
function mockYouTubeMusic(t: TestContext) {
    const requests: string[] = [];
    t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
        const { browseId } = JSON.parse(String(init?.body));
        requests.push(browseId);
        if (browseId === ALBUM_BROWSE_ID) return Response.json(loadFixture('album'));
        return new Response('', { status: 500 });
    });
    return requests;
}

/** An album saved before the marker existed: its tracks have null, one is rated. */
async function insertOldAlbum(browseId = ALBUM_BROWSE_ID) {
    const [album] = await testDb
        .insert(albumsTable)
        .values({
            artistName: 'tripleS',
            title: '<LOVE&POP> pt.1',
            type: 'album',
            releaseYear: 2026,
            youtubeBrowseId: browseId,
            status: 'listening',
        })
        .returning();
    await testDb.insert(albumTracksTable).values([
        { albumId: album.id, position: 1, title: "Sad Girls Schemin'", videoId: 'gFyymeY7-7A', rating: 8 },
        { albumId: album.id, position: 3, title: 'Baby Flower', videoId: '6q8UMVXhXsE' },
        // No longer on the album at YouTube Music.
        { albumId: album.id, position: 9, title: 'Bonus', videoId: 'gone0000000' },
    ]);
    return album;
}

async function savedTracks() {
    return testDb
        .select({ title: albumTracksTable.title, hasMusicVideo: albumTracksTable.hasMusicVideo, rating: albumTracksTable.rating })
        .from(albumTracksTable)
        .orderBy(asc(albumTracksTable.position));
}

describe('backfillMusicVideos', () => {
    it('marks the music videos of old albums and keeps their ratings', async (t) => {
        mockYouTubeMusic(t);
        await insertOldAlbum();

        await backfillMusicVideos(0);

        assert.deepEqual(await savedTracks(), [
            { title: "Sad Girls Schemin'", hasMusicVideo: false, rating: 8 },
            { title: 'Baby Flower', hasMusicVideo: true, rating: null },
            // Not found any more: false, so it is not asked for again.
            { title: 'Bonus', hasMusicVideo: false, rating: null },
        ]);
    });

    it('does not ask YouTube Music again for albums that are already marked', async (t) => {
        const requests = mockYouTubeMusic(t);
        await insertOldAlbum();
        await backfillMusicVideos(0);

        await backfillMusicVideos(0);

        assert.deepEqual(requests, [ALBUM_BROWSE_ID]);
    });

    it('leaves an album unknown when YouTube Music fails, so the next start tries again', async (t) => {
        mockYouTubeMusic(t);
        t.mock.method(console, 'error', () => {});
        await insertOldAlbum('MPREb_unavailable');

        await backfillMusicVideos(0);

        const tracks = await savedTracks();
        assert.ok(tracks.every((track) => track.hasMusicVideo === null));
    });
});
