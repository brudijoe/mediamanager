import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { toAlbumDto } from './albums.js';
import { albumsTable, albumTracksTable, artistsTable, youtubeChannelsTable } from './db/schema.js';
import { parseDiscographyShelves } from './lib/youtube-music.js';
import { MAX_URL_LENGTH } from './lib/validation.js';
import { resetTestDatabase, testDb } from './testing/test-database.js';
import { setYouTubeApiKey } from './testing/youtube-api-key.js';

beforeEach(resetTestDatabase);

// Real (trimmed) YouTube Music responses for tripleS – <LOVE&POP> pt.1.
function loadFixture(name: string): unknown {
    const file = new URL(`./lib/fixtures/youtube-music/${name}.json`, import.meta.url);
    return JSON.parse(readFileSync(file, 'utf-8'));
}

const ALBUM_BROWSE_ID = 'MPREb_WeIqZ7U4ro3';
const ALBUM_PLAYLIST_ID = 'OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo';
const OFFICIAL_CHANNEL_ID = 'UCJnL-TBcsYrF2SLs7tmiC8Q';
const CREATED_AT = new Date('2026-01-01T00:00:00.000Z');

type Album = typeof albumsTable.$inferSelect;
type AlbumTrack = typeof albumTracksTable.$inferSelect;
type NewAlbum = typeof albumsTable.$inferInsert;
type NewTrack = Omit<typeof albumTracksTable.$inferInsert, 'albumId'>;

// For the helper tests, which work on plain objects without a database.
function makeAlbum(overrides: Partial<Album> = {}): Album {
    return {
        id: 1,
        artistId: null,
        artistName: 'tripleS',
        youtubeArtistChannelId: 'UCn33sVkKks4vU4CbOXXmjQA',
        title: '<LOVE&POP> pt.1',
        type: 'album',
        releaseDate: null,
        releaseYear: 2026,
        coverUrl: null,
        youtubeBrowseId: ALBUM_BROWSE_ID,
        youtubePlaylistId: ALBUM_PLAYLIST_ID,
        status: 'to-listen',
        listenedAt: null,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        ...overrides,
    };
}

function makeTrack(overrides: Partial<AlbumTrack> = {}): AlbumTrack {
    return {
        id: 1,
        albumId: 1,
        position: 1,
        title: "Sad Girls Schemin'",
        videoId: 'gFyymeY7-7A',
        durationSeconds: 162,
        hasMusicVideo: false,
        rating: null,
        skipped: false,
        fromPc: false,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        ...overrides,
    };
}

async function addArtist(name = 'tripleS') {
    const [artist] = await testDb.insert(artistsTable).values({ name }).returning();
    return artist;
}

async function addAlbum(overrides: Partial<NewAlbum> = {}, tracks: NewTrack[] = []) {
    const [album] = await testDb.insert(albumsTable).values({
        artistName: 'tripleS',
        title: '<LOVE&POP> pt.1',
        type: 'album',
        releaseYear: 2026,
        youtubeBrowseId: ALBUM_BROWSE_ID,
        ...overrides,
    }).returning();
    let savedTracks: AlbumTrack[] = [];
    if (tracks.length > 0) {
        savedTracks = await testDb
            .insert(albumTracksTable)
            .values(tracks.map((track) => ({ ...track, albumId: album.id })))
            .returning();
    }
    return { album, tracks: savedTracks };
}

function track(position: number, values: Partial<NewTrack> = {}): NewTrack {
    return { position, title: `Track ${position}`, videoId: `video-${position}`, durationSeconds: 100, ...values };
}

async function savedAlbums() {
    return testDb.select().from(albumsTable);
}

async function savedTracks() {
    const tracks = await testDb.select().from(albumTracksTable);
    return tracks.sort((first, second) => first.id - second.id);
}

// Answers YouTube Music requests with the album fixtures and the Data API with
// an auto-generated track description. Returns the requested YouTube Music IDs.
function mockYouTube(t: TestContext) {
    const youtubeMusicRequests: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (url.hostname === 'www.googleapis.com') {
            return Response.json({
                items: [{ id: 'gFyymeY7-7A', snippet: { description: 'Released on: 2026-06-01' } }],
            });
        }
        const { browseId } = JSON.parse(String(init?.body));
        youtubeMusicRequests.push(browseId);
        if (browseId === `VL${ALBUM_PLAYLIST_ID}`) return Response.json(loadFixture('album-playlist'));
        if (browseId === ALBUM_BROWSE_ID) return Response.json(loadFixture('album'));
        return Response.json({});
    });
    return youtubeMusicRequests;
}

function jsonRequest(method: string, body: unknown): RequestInit {
    return {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    };
}

describe('album helpers', () => {
    it('reports a music video marker that is not loaded yet as false', () => {
        const dto = toAlbumDto(makeAlbum(), [makeTrack({ hasMusicVideo: null }), makeTrack({ id: 2, position: 2, hasMusicVideo: true })], []);
        assert.deepEqual(dto.tracks.map((track) => track.hasMusicVideo), [false, true]);
    });

    it('calls a song from the PC imported until it is rated or skipped', () => {
        const dto = toAlbumDto(makeAlbum(), [
            makeTrack({ id: 1, position: 1, fromPc: true }),
            makeTrack({ id: 2, position: 2, fromPc: true, rating: 8 }),
            makeTrack({ id: 3, position: 3, fromPc: true, skipped: true }),
            makeTrack({ id: 4, position: 4 }),
        ], []);
        assert.deepEqual(dto.tracks.map((track) => track.isImported), [true, false, false, false]);
    });

    it('adds sorted tracks, track count and total duration to an album', () => {
        const album = toAlbumDto(makeAlbum(), [
            makeTrack({ id: 2, position: 3, durationSeconds: 188, rating: 10 }),
            makeTrack({ id: 1, position: 1, durationSeconds: 162 }),
            makeTrack({ id: 3, position: 2, durationSeconds: null }),
            makeTrack({ id: 4, albumId: 2, position: 1, durationSeconds: 999 }),
        ], []);

        assert.deepEqual(album.tracks.map((track) => track.position), [1, 2, 3]);
        assert.equal(album.trackCount, 3);
        assert.equal(album.totalDurationSeconds, 162 + 188);
        assert.equal(album.rating, 10);
    });

    it('finds the artist of an album by its name until one is saved', () => {
        const artists = [{ id: 4, name: 'tripleS' }, { id: 7, name: 'Yves' }];
        const matchedArtistId = (album: Partial<Album>) => toAlbumDto(makeAlbum(album), [], artists).matchedArtistId;

        assert.equal(matchedArtistId({ artistId: 7, artistName: 'tripleS' }), 7);
        assert.equal(matchedArtistId({ artistId: null, artistName: 'YVES' }), 7);
        assert.equal(matchedArtistId({ artistId: null, artistName: 'ARTMS' }), null);
    });
});

describe('listing albums', () => {
    it('returns all albums with their own tracks and derived values', async () => {
        await addAlbum({}, [
            track(1, { durationSeconds: 162, rating: 9 }),
            track(2, { durationSeconds: 162, rating: 8 }),
        ]);
        await addAlbum({ title: 'Other', youtubeBrowseId: 'MPREb_other' }, [track(1, { durationSeconds: 500 })]);

        const response = await app.request('/albums');

        assert.equal(response.status, 200);
        const { albums } = await response.json();
        assert.equal(albums.length, 2);
        assert.equal(albums[0].trackCount, 2);
        assert.equal(albums[0].totalDurationSeconds, 324);
        assert.equal(albums[0].rating, 8.5);
        assert.equal(albums[1].trackCount, 1);
    });

    it('returns one album with its tracks in order', async () => {
        const { album } = await addAlbum({}, [track(2), track(1)]);

        const response = await app.request(`/albums/${album.id}`);

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.title, '<LOVE&POP> pt.1');
        assert.deepEqual(body.tracks.map((albumTrack: AlbumTrack) => albumTrack.position), [1, 2]);
    });

    it('returns 404 for an unknown album', async () => {
        const response = await app.request('/albums/99');

        assert.equal(response.status, 404);
    });
});

describe('importing an album', () => {
    it('imports an album from a playlist link', async (t) => {
        setYouTubeApiKey(t, undefined);
        const youtubeMusicRequests = mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `  https://www.youtube.com/watch?v=gFyymeY7-7A&list=${ALBUM_PLAYLIST_ID}  `,
        }));

        assert.equal(response.status, 201);
        assert.deepEqual(youtubeMusicRequests, [`VL${ALBUM_PLAYLIST_ID}`, ALBUM_BROWSE_ID]);

        const [album] = await savedAlbums();
        assert.equal(album.title, '<LOVE&POP> pt.1');
        assert.equal(album.artistName, 'tripleS');
        assert.equal(album.artistId, null);
        assert.equal(album.youtubeBrowseId, ALBUM_BROWSE_ID);
        assert.equal(album.status, 'to-listen');
        assert.equal(album.releaseYear, 2026);
        // Without an API key only the year is known.
        assert.equal(album.releaseDate, null);

        const tracks = await savedTracks();
        assert.equal(tracks.length, 7);
        assert.equal(tracks[0].albumId, album.id);
        assert.equal(tracks[0].position, 1);
        assert.equal(tracks[0].title, "Sad Girls Schemin'");
        assert.equal(tracks[0].videoId, 'gFyymeY7-7A');
        assert.equal(tracks[0].durationSeconds, 162);
        // Only the title song "Baby Flower" has an official music video.
        assert.deepEqual(tracks.filter((track) => track.hasMusicVideo).map((track) => track.title), ['Baby Flower']);

        const body = await response.json();
        assert.equal(body.trackCount, 7);
        assert.equal(body.tracks[2].hasMusicVideo, true);
        assert.equal(body.totalDurationSeconds, 1026);
        assert.equal(body.rating, null);
    });

    it('saves the exact release date when the Data API knows it', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));

        assert.equal(response.status, 201);
        const [album] = await savedAlbums();
        assert.equal(album.releaseDate, '2026-06-01');
        assert.equal(album.releaseYear, 2026);
    });

    it('imports an album from the discography for an artist', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const youtubeMusicRequests = mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: artist.id,
        }));

        assert.equal(response.status, 201);
        assert.deepEqual(youtubeMusicRequests, [ALBUM_BROWSE_ID]);
        const [album] = await savedAlbums();
        assert.equal(album.artistId, artist.id);
    });

    it('saves an album with songs from the PC as listened, without a date, and marks these songs', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: artist.id,
            fromPcVideoIds: ['gFyymeY7-7A'],
        }));

        assert.equal(response.status, 201);
        const [album] = await savedAlbums();
        assert.equal(album.status, 'listened');
        assert.equal(album.listenedAt, null);
        const tracks = await savedTracks();
        assert.equal(tracks.length, 7);
        assert.deepEqual(tracks.filter((saved) => saved.fromPc).map((saved) => saved.title), ["Sad Girls Schemin'"]);
    });

    it('rejects songs from the PC without an artist or from another album', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const youtubeMusicRequests = mockYouTube(t);

        const withoutArtist = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            fromPcVideoIds: ['gFyymeY7-7A'],
        }));
        assert.equal(withoutArtist.status, 400);
        assert.equal(youtubeMusicRequests.length, 0);

        const otherAlbum = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: artist.id,
            fromPcVideoIds: ['gFyymeY7-7A', 'not-on-album'],
        }));
        assert.equal(otherAlbum.status, 400);
        assert.deepEqual(await savedAlbums(), []);
    });

    it('leaves an album that is already saved untouched when songs come from the PC', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        const { album } = await addAlbum({ status: 'listening' }, [track(1, { videoId: 'gFyymeY7-7A', rating: 9 }), track(2)]);
        const tracksBefore = await savedTracks();
        mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: artist.id,
            fromPcVideoIds: ['gFyymeY7-7A'],
        }));

        assert.equal(response.status, 409);
        assert.deepEqual(await savedAlbums(), [album]);
        assert.deepEqual(await savedTracks(), tracksBefore);
    });

    it('does not ask YouTube Music for an unknown artist', async (t) => {
        const youtubeMusicRequests = mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: 99,
        }));

        assert.equal(response.status, 404);
        assert.equal(youtubeMusicRequests.length, 0);
        assert.deepEqual(await savedAlbums(), []);
    });

    it('rejects links that are not albums', async (t) => {
        const youtubeMusicRequests = mockYouTube(t);

        for (const body of [
            { url: 'https://www.youtube.com/watch?v=gFyymeY7-7A' },
            { url: 'https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG' },
            { browseId: 'not-an-album' },
            // A real album link, but longer than any real link may be.
            { url: `https://music.youtube.com/playlist?list=OLAK5uy_example&x=${'a'.repeat(MAX_URL_LENGTH)}` },
            { browseId: `MPREb_${'a'.repeat(100)}` },
            {},
        ]) {
            const response = await app.request('/albums', jsonRequest('POST', body));
            assert.equal(response.status, 400, JSON.stringify(body));
        }
        assert.equal(youtubeMusicRequests.length, 0);
    });

    it('rejects an album that was already added, also through another link', async (t) => {
        setYouTubeApiKey(t, undefined);
        mockYouTube(t);
        const first = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));
        assert.equal(first.status, 201);
        const saved = await first.json();

        // The playlist link leads to the same album.
        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/playlist?list=${ALBUM_PLAYLIST_ID}`,
        }));

        assert.equal(response.status, 409);
        // The id lets the app link to the saved album.
        assert.deepEqual(await response.json(), { error: 'This album has already been added.', albumId: saved.id });
        assert.equal((await savedAlbums()).length, 1);
        assert.equal((await savedTracks()).length, 7);
    });

    it('reports when YouTube Music cannot be reached', async (t) => {
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }));

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));

        assert.equal(response.status, 502);
        const body = await response.json();
        assert.match(body.error, /Could not load the album from YouTube Music/);
        assert.deepEqual(await savedAlbums(), []);
    });
});

describe('editing an album', () => {
    it('requires an artist before an album is marked as listened', async () => {
        const { album } = await addAlbum();

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listened' }));

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), {
            error: 'An artist is required when an album is marked as listened.',
        });
        const [saved] = await savedAlbums();
        assert.equal(saved.status, 'to-listen');
    });

    it('marks an album as listened and assigns the artist', async () => {
        const artist = await addArtist();
        const { album } = await addAlbum({}, [track(1, { rating: 10 })]);

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', {
            status: 'listened',
            artistId: artist.id,
        }));

        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, 'listened');
        assert.equal(body.artistId, artist.id);
        assert.equal(body.rating, 10);
        const [saved] = await savedAlbums();
        assert.equal(saved.status, 'listened');
        assert.equal(saved.artistId, artist.id);
    });

    it('remembers when an album was listened to for the first time', async () => {
        const artist = await addArtist();
        const { album } = await addAlbum({ artistId: artist.id });
        const before = new Date();

        await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listening' }));
        assert.equal((await savedAlbums())[0].listenedAt, null);

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listened' }));
        const { listenedAt } = await response.json();
        assert.ok(new Date(listenedAt) >= before && new Date(listenedAt) <= new Date());
        assert.equal((await savedAlbums())[0].listenedAt?.toISOString(), listenedAt);
    });

    it('keeps the first date when an album is listened to again', async () => {
        const artist = await addArtist();
        const listenedAt = new Date('2026-03-01T20:00:00.000Z');
        const { album } = await addAlbum({ artistId: artist.id, status: 'listened', listenedAt });

        await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listening' }));
        await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listened' }));

        assert.deepEqual((await savedAlbums())[0].listenedAt, listenedAt);
    });

    it('does not invent a date when an already listened album is edited', async () => {
        const artist = await addArtist();
        const { album } = await addAlbum({ artistId: artist.id, status: 'listened' });

        await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { status: 'listened', type: 'ep' }));

        const [saved] = await savedAlbums();
        assert.equal(saved.type, 'ep');
        assert.equal(saved.listenedAt, null);
    });

    it('rejects an artist that does not exist', async () => {
        const { album } = await addAlbum();

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { artistId: 99 }));

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'The selected artist does not exist.' });
        const [saved] = await savedAlbums();
        assert.equal(saved.artistId, null);
    });

    it('changes only the fields that are sent', async () => {
        const artist = await addArtist();
        const { album } = await addAlbum({ artistId: artist.id, status: 'listening' });

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { type: 'ep' }));

        assert.equal(response.status, 200);
        const [saved] = await savedAlbums();
        assert.equal(saved.type, 'ep');
        assert.equal(saved.status, 'listening');
        assert.equal(saved.artistId, artist.id);
    });

    it('keeps the release year in line with a new release date', async () => {
        const { album } = await addAlbum({ releaseYear: 2026 });

        const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', { releaseDate: '2025-11-25' }));

        assert.equal(response.status, 200);
        const [saved] = await savedAlbums();
        assert.equal(saved.releaseDate, '2025-11-25');
        assert.equal(saved.releaseYear, 2025);
    });

    it('rejects invalid album details', async () => {
        const { album } = await addAlbum();

        for (const body of [
            {},
            { status: 'heard' },
            { type: 'mixtape' },
            { releaseDate: '25.11.2026' },
            { artistId: -1 },
        ]) {
            const response = await app.request(`/albums/${album.id}`, jsonRequest('PATCH', body));
            assert.equal(response.status, 400, JSON.stringify(body));
        }
    });

    it('returns 404 when updating an unknown album', async () => {
        const response = await app.request('/albums/99', jsonRequest('PATCH', { status: 'listening' }));

        assert.equal(response.status, 404);
    });
});

describe('performers of a song', () => {
    it('are the saved artist and the guests of the title, in the album and after rating', async () => {
        const tripleS = await addArtist();
        const yves = await addArtist('Yves');
        const { album, tracks } = await addAlbum({}, [track(1, { title: 'Duet (feat. YVES & AKRIILA)' })]);
        const performers = [
            { artistId: tripleS.id, name: 'tripleS' },
            { artistId: yves.id, name: 'Yves' },
            { artistId: null, name: 'AKRIILA' },
        ];

        const loaded = await (await app.request(`/albums/${album.id}`)).json();
        assert.deepEqual(loaded.tracks[0].performers, performers);

        const rated = await app.request(`/albums/${album.id}/tracks/${tracks[0].id}`, jsonRequest('PATCH', { rating: 9 }));
        assert.deepEqual((await rated.json()).performers, performers);
    });
});

describe('rating tracks', () => {
    it('rates a track and removes the rating again', async () => {
        const { album, tracks } = await addAlbum({}, [track(1)]);
        const path = `/albums/${album.id}/tracks/${tracks[0].id}`;

        const rated = await app.request(path, jsonRequest('PATCH', { rating: 9 }));
        assert.equal(rated.status, 200);
        assert.equal((await rated.json()).rating, 9);
        assert.equal((await savedTracks())[0].rating, 9);

        const unrated = await app.request(path, jsonRequest('PATCH', { rating: null }));
        assert.equal(unrated.status, 200);
        assert.equal((await savedTracks())[0].rating, null);
    });

    it('skips a track, and a new rating takes the skip back', async () => {
        const { album, tracks } = await addAlbum({}, [track(1, { rating: 6 })]);
        const path = `/albums/${album.id}/tracks/${tracks[0].id}`;

        const skipped = await app.request(path, jsonRequest('PATCH', { rating: null, skipped: true }));
        assert.equal(skipped.status, 200);
        assert.equal((await skipped.json()).skipped, true);
        assert.equal((await savedTracks())[0].rating, null);

        await app.request(path, jsonRequest('PATCH', { rating: 8 }));
        const [saved] = await savedTracks();
        assert.equal(saved.rating, 8);
        assert.equal(saved.skipped, false);
    });

    it('remembers that a song came from the PC after it is rated', async () => {
        const { album, tracks } = await addAlbum({}, [track(1, { fromPc: true })]);

        const response = await app.request(
            `/albums/${album.id}/tracks/${tracks[0].id}`,
            jsonRequest('PATCH', { rating: 8 }),
        );

        assert.equal(response.status, 200);
        const song = await response.json();
        assert.equal(song.fromPc, true);
        assert.equal(song.isImported, false);
    });

    it('rejects a skipped track with a rating', async () => {
        const { album, tracks } = await addAlbum({}, [track(1)]);

        const response = await app.request(
            `/albums/${album.id}/tracks/${tracks[0].id}`,
            jsonRequest('PATCH', { rating: 7, skipped: true }),
        );

        assert.equal(response.status, 400);
        const [saved] = await savedTracks();
        assert.equal(saved.rating, null);
        assert.equal(saved.skipped, false);
    });

    it('rejects ratings outside 1 to 10', async () => {
        const { album, tracks } = await addAlbum({}, [track(1)]);

        for (const rating of [0, 11, 7.5, '9']) {
            const response = await app.request(
                `/albums/${album.id}/tracks/${tracks[0].id}`,
                jsonRequest('PATCH', { rating }),
            );
            assert.equal(response.status, 400, String(rating));
        }
        assert.equal((await savedTracks())[0].rating, null);
    });

    it('returns 404 for a track of another album', async () => {
        const { tracks } = await addAlbum({}, [track(1)]);
        const { album: otherAlbum } = await addAlbum({ youtubeBrowseId: 'MPREb_other' });

        const response = await app.request(
            `/albums/${otherAlbum.id}/tracks/${tracks[0].id}`,
            jsonRequest('PATCH', { rating: 9 }),
        );

        assert.equal(response.status, 404);
        assert.equal((await savedTracks())[0].rating, null);
    });
});

describe('deleting albums and tracks', () => {
    it('deletes a track and keeps the others', async () => {
        const { album, tracks } = await addAlbum({}, [track(1), track(2)]);

        const response = await app.request(`/albums/${album.id}/tracks/${tracks[0].id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual((await savedTracks()).map((albumTrack) => albumTrack.position), [2]);
    });

    it('returns 404 when deleting a track of another album', async () => {
        const { tracks } = await addAlbum({}, [track(1)]);
        const { album: otherAlbum } = await addAlbum({ youtubeBrowseId: 'MPREb_other' });

        const response = await app.request(`/albums/${otherAlbum.id}/tracks/${tracks[0].id}`, { method: 'DELETE' });

        assert.equal(response.status, 404);
        assert.equal((await savedTracks()).length, 1);
    });

    it('deletes an album together with its tracks', async () => {
        const { album } = await addAlbum({}, [track(1), track(2)]);
        const { album: otherAlbum } = await addAlbum({ youtubeBrowseId: 'MPREb_other' }, [track(1)]);

        const response = await app.request(`/albums/${album.id}`, { method: 'DELETE' });

        assert.equal(response.status, 204);
        assert.deepEqual((await savedAlbums()).map((saved) => saved.id), [otherAlbum.id]);
        assert.deepEqual((await savedTracks()).map((saved) => saved.albumId), [otherAlbum.id]);
    });

    it('returns 404 when deleting an unknown album', async () => {
        const response = await app.request('/albums/99', { method: 'DELETE' });

        assert.equal(response.status, 404);
    });
});

describe('artist discography', () => {
    async function addArtistWithChannel() {
        const artist = await addArtist();
        await testDb.insert(youtubeChannelsTable).values({
            artistId: artist.id,
            name: 'tripleS official',
            url: 'https://www.youtube.com/@triplescosmos/videos',
        });
        return artist;
    }

    it('lists the releases and marks the ones already imported', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        const artist = await addArtistWithChannel();
        await addAlbum();

        const albumParams = parseDiscographyShelves(loadFixture('artist'))[0].more?.params;
        let channelLookup: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = new URL(String(input));
            if (url.hostname === 'www.googleapis.com') {
                channelLookup = url;
                return Response.json({ items: [{ id: OFFICIAL_CHANNEL_ID }] });
            }
            const { browseId, params } = JSON.parse(String(init?.body));
            if (browseId === OFFICIAL_CHANNEL_ID) return Response.json(loadFixture('artist'));
            if (params === albumParams) return Response.json(loadFixture('discography-albums'));
            return Response.json(loadFixture('discography-singles'));
        });

        const response = await app.request(`/artists/${artist.id}/discography`);

        assert.equal(response.status, 200);
        assert.equal(channelLookup?.searchParams.get('forHandle'), '@triplescosmos');
        const { releases } = await response.json();
        assert.equal(releases.length, 37);
        assert.deepEqual(
            releases.filter((release: { imported: boolean }) => release.imported).map((release: { browseId: string }) => release.browseId),
            [ALBUM_BROWSE_ID],
        );
    });

    it('asks YouTube Music for the official channel before a fan channel', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        const artist = await addArtist();
        // Added first, so without the type it would be asked first.
        await testDb.insert(youtubeChannelsTable).values({
            artistId: artist.id,
            name: 'MangoNim',
            url: 'https://www.youtube.com/@MangoNimYT/videos',
            type: 'fan',
        });
        await testDb.insert(youtubeChannelsTable).values({
            artistId: artist.id,
            name: 'tripleS official',
            url: 'https://www.youtube.com/@triplescosmos/videos',
        });

        const handleLookups: (string | null)[] = [];
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = new URL(String(input));
            if (url.hostname === 'www.googleapis.com') {
                handleLookups.push(url.searchParams.get('forHandle'));
                return Response.json({ items: [{ id: OFFICIAL_CHANNEL_ID }] });
            }
            const { browseId } = JSON.parse(String(init?.body));
            if (browseId === OFFICIAL_CHANNEL_ID) return Response.json(loadFixture('artist'));
            return Response.json(loadFixture('discography-singles'));
        });

        const response = await app.request(`/artists/${artist.id}/discography`);

        assert.equal(response.status, 200);
        assert.deepEqual(handleLookups, ['@triplescosmos']);
    });

    it('asks the music channel before the official channel', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtist();
        // Added first, so without the type it would be asked first.
        await testDb.insert(youtubeChannelsTable).values([
            { artistId: artist.id, name: 'tripleS official', url: 'https://www.youtube.com/channel/UCvideos/videos' },
            { artistId: artist.id, name: 'tripleS', url: `https://music.youtube.com/channel/${OFFICIAL_CHANNEL_ID}`, type: 'music' },
        ]);
        const browseIds: string[] = [];
        t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
            const { browseId } = JSON.parse(String(init?.body));
            browseIds.push(browseId);
            if (browseId === OFFICIAL_CHANNEL_ID) return Response.json(loadFixture('artist'));
            return Response.json(loadFixture('discography-singles'));
        });

        const response = await app.request(`/artists/${artist.id}/discography`);

        assert.equal(response.status, 200);
        assert.equal(browseIds[0], OFFICIAL_CHANNEL_ID);
        assert.equal(browseIds.includes('UCvideos'), false);
    });

    it('asks for a YouTube channel when the artist has none', async () => {
        const artist = await addArtist();

        const response = await app.request(`/artists/${artist.id}/discography`);

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), {
            error: 'Add a YouTube channel to this artist to load its releases.',
        });
    });

    it('reports a handle that cannot be resolved without an API key', async (t) => {
        setYouTubeApiKey(t, undefined);
        const artist = await addArtistWithChannel();
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('No request is possible without a channel ID.');
        });

        const response = await app.request(`/artists/${artist.id}/discography`);

        assert.equal(response.status, 502);
        assert.deepEqual(await response.json(), {
            error: 'Could not find the YouTube channel ID of this artist.',
        });
    });

    it('returns 404 for an unknown artist', async () => {
        const response = await app.request('/artists/99/discography');

        assert.equal(response.status, 404);
    });
});
