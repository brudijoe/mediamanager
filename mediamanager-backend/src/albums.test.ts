import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it, type TestContext } from 'node:test';
import app from './app.js';
import { calculateAlbumRating, toAlbumDto } from './albums.js';
import { db } from './db/index.js';
import { albumsTable, albumTracksTable, artistsTable, youtubeChannelsTable } from './db/schema.js';
import { parseDiscographyShelves } from './lib/youtube-music.js';
import { MAX_URL_LENGTH } from './lib/validation.js';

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
        rating: null,
        skipped: false,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        ...overrides,
    };
}

// Simulates `db.select().from(table)…` for any mix of .where/.limit/.orderBy.
// The rows are already "filtered": each test passes the rows a query should find.
function mockSelect(t: TestContext, rowsByTable: Map<unknown, unknown[]>) {
    function queryResult(rows: unknown[]): any {
        const result: any = Promise.resolve(rows);
        result.where = () => queryResult(rows);
        result.limit = async () => rows;
        result.orderBy = async () => rows;
        return result;
    }
    t.mock.method(db, 'select', () => ({
        from: (table: unknown) => queryResult(rowsByTable.get(table) ?? []),
    }));
}

// Records the values of `db.update(table).set(values).where().returning()`.
function mockUpdate(t: TestContext, returnedRow: (values: Record<string, unknown>) => unknown | undefined) {
    const updates: Array<Record<string, unknown>> = [];
    t.mock.method(db, 'update', () => ({
        set: (values: Record<string, unknown>) => {
            updates.push(values);
            const row = returnedRow(values);
            return { where: () => ({ returning: async () => (row ? [row] : []) }) };
        },
    }));
    return updates;
}

function mockDelete(t: TestContext, deletedRows: unknown[]) {
    t.mock.method(db, 'delete', () => ({
        where: () => ({ returning: async () => deletedRows }),
    }));
}

// Simulates the insert transaction of POST /albums and records what was saved.
function mockAlbumInsert(t: TestContext, options: { duplicate?: boolean } = {}) {
    const saved: { album?: Record<string, unknown>; tracks?: Array<Record<string, unknown>> } = {};
    const transaction = {
        insert: (table: unknown) => ({
            values: (values: any) => {
                if (table === albumsTable) {
                    saved.album = values;
                    const rows = options.duplicate ? [] : [makeAlbum({ ...values, id: 1 })];
                    return { onConflictDoNothing: () => ({ returning: async () => rows }) };
                }
                saved.tracks = values;
                return {
                    returning: async () => values.map((track: Partial<AlbumTrack>, index: number) =>
                        makeTrack({ ...track, id: index + 1 })),
                };
            },
        }),
    };
    t.mock.method(db, 'transaction', async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction));
    return saved;
}

function setYouTubeApiKey(t: TestContext, value: string | undefined) {
    const previousApiKey = process.env.YOUTUBE_API_KEY;
    if (value === undefined) {
        delete process.env.YOUTUBE_API_KEY;
    } else {
        process.env.YOUTUBE_API_KEY = value;
    }
    t.after(() => {
        if (previousApiKey === undefined) {
            delete process.env.YOUTUBE_API_KEY;
        } else {
            process.env.YOUTUBE_API_KEY = previousApiKey;
        }
    });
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
    it('has no album rating while no track is rated', () => {
        assert.equal(calculateAlbumRating([]), null);
        assert.equal(calculateAlbumRating([{ rating: null }, { rating: null }]), null);
    });

    it('ignores unrated tracks in the album rating', () => {
        assert.equal(calculateAlbumRating([{ rating: 8 }, { rating: null }, { rating: 7 }]), 7.5);
    });

    it('rounds the album rating normally to one decimal', () => {
        const ratings = (values: number[]) => values.map((rating) => ({ rating }));
        assert.equal(calculateAlbumRating(ratings([7, 7, 8])), 7.3);
        assert.equal(calculateAlbumRating(ratings([7, 7, 8, 7, 8])), 7.4);
        // 11 × 7 + 9 × 8 = 149 → 149 / 20 = 7.45 → 7.5
        assert.equal(calculateAlbumRating(ratings([...Array(11).fill(7), ...Array(9).fill(8)])), 7.5);
    });

    it('adds sorted tracks, track count and total duration to an album', () => {
        const album = toAlbumDto(makeAlbum(), [
            makeTrack({ id: 2, position: 3, durationSeconds: 188, rating: 10 }),
            makeTrack({ id: 1, position: 1, durationSeconds: 162 }),
            makeTrack({ id: 3, position: 2, durationSeconds: null }),
            makeTrack({ id: 4, albumId: 2, position: 1, durationSeconds: 999 }),
        ]);

        assert.deepEqual(album.tracks.map((track) => track.position), [1, 2, 3]);
        assert.equal(album.trackCount, 3);
        assert.equal(album.totalDurationSeconds, 162 + 188);
        assert.equal(album.rating, 10);
    });
});

describe('album routes', () => {
    it('returns all albums with their tracks and derived values', async (t) => {
        mockSelect(t, new Map<unknown, unknown[]>([
            [albumsTable, [makeAlbum()]],
            [albumTracksTable, [makeTrack({ rating: 9 }), makeTrack({ id: 2, position: 2, rating: 8 })]],
        ]));

        const response = await app.request('/albums');

        assert.equal(response.status, 200);
        const { albums } = await response.json();
        assert.equal(albums.length, 1);
        assert.equal(albums[0].trackCount, 2);
        assert.equal(albums[0].totalDurationSeconds, 324);
        assert.equal(albums[0].rating, 8.5);
    });

    it('returns 404 for an unknown album', async (t) => {
        mockSelect(t, new Map());

        const response = await app.request('/albums/99');

        assert.equal(response.status, 404);
    });

    it('imports an album from a playlist link', async (t) => {
        setYouTubeApiKey(t, undefined);
        const youtubeMusicRequests = mockYouTube(t);
        const saved = mockAlbumInsert(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `  https://www.youtube.com/watch?v=gFyymeY7-7A&list=${ALBUM_PLAYLIST_ID}  `,
        }));

        assert.equal(response.status, 201);
        assert.deepEqual(youtubeMusicRequests, [`VL${ALBUM_PLAYLIST_ID}`, ALBUM_BROWSE_ID]);
        assert.equal(saved.album?.title, '<LOVE&POP> pt.1');
        assert.equal(saved.album?.artistName, 'tripleS');
        assert.equal(saved.album?.artistId, null);
        assert.equal(saved.album?.youtubeBrowseId, ALBUM_BROWSE_ID);
        assert.equal(saved.album?.releaseYear, 2026);
        // Without an API key only the year is known.
        assert.equal(saved.album?.releaseDate, null);
        assert.equal(saved.tracks?.length, 7);
        assert.deepEqual(saved.tracks?.[0], {
            albumId: 1,
            position: 1,
            title: "Sad Girls Schemin'",
            videoId: 'gFyymeY7-7A',
            durationSeconds: 162,
        });

        const album = await response.json();
        assert.equal(album.status, 'to-listen');
        assert.equal(album.trackCount, 7);
        assert.equal(album.totalDurationSeconds, 1026);
        assert.equal(album.rating, null);
    });

    it('saves the exact release date when the Data API knows it', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        mockYouTube(t);
        const saved = mockAlbumInsert(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));

        assert.equal(response.status, 201);
        assert.equal(saved.album?.releaseDate, '2026-06-01');
        assert.equal(saved.album?.releaseYear, 2026);
    });

    it('imports an album from the discography for an artist', async (t) => {
        setYouTubeApiKey(t, undefined);
        mockSelect(t, new Map([[artistsTable, [{ id: 4 }]]]));
        const youtubeMusicRequests = mockYouTube(t);
        const saved = mockAlbumInsert(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: 4,
        }));

        assert.equal(response.status, 201);
        assert.deepEqual(youtubeMusicRequests, [ALBUM_BROWSE_ID]);
        assert.equal(saved.album?.artistId, 4);
    });

    it('does not ask YouTube Music for an unknown artist', async (t) => {
        mockSelect(t, new Map());
        const youtubeMusicRequests = mockYouTube(t);

        const response = await app.request('/albums', jsonRequest('POST', {
            browseId: ALBUM_BROWSE_ID,
            artistId: 99,
        }));

        assert.equal(response.status, 404);
        assert.equal(youtubeMusicRequests.length, 0);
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

    it('rejects an album that was already added', async (t) => {
        setYouTubeApiKey(t, undefined);
        mockYouTube(t);
        mockAlbumInsert(t, { duplicate: true });

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'This album has already been added.' });
    });

    it('reports when YouTube Music cannot be reached', async (t) => {
        t.mock.method(console, 'error', () => {});
        t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }));
        t.mock.method(db, 'transaction', async () => {
            throw new Error('Nothing must be saved.');
        });

        const response = await app.request('/albums', jsonRequest('POST', {
            url: `https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`,
        }));

        assert.equal(response.status, 502);
        const body = await response.json();
        assert.match(body.error, /Could not load the album from YouTube Music/);
    });

    it('requires an artist before an album is marked as listened', async (t) => {
        mockSelect(t, new Map([[albumsTable, [makeAlbum({ artistId: null })]]]));
        const updates = mockUpdate(t, () => {
            throw new Error('A listened album without artist must not be saved.');
        });

        const response = await app.request('/albums/1', jsonRequest('PATCH', { status: 'listened' }));

        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), {
            error: 'An artist is required when an album is marked as listened.',
        });
        assert.equal(updates.length, 0);
    });

    it('marks an album as listened and assigns the artist', async (t) => {
        mockSelect(t, new Map<unknown, unknown[]>([
            [albumsTable, [makeAlbum()]],
            [artistsTable, [{ id: 4 }]],
            [albumTracksTable, [makeTrack({ rating: 10 })]],
        ]));
        const updates = mockUpdate(t, (values) => makeAlbum(values));

        const response = await app.request('/albums/1', jsonRequest('PATCH', {
            status: 'listened',
            artistId: 4,
        }));

        assert.equal(response.status, 200);
        assert.deepEqual(updates, [{ status: 'listened', artistId: 4 }]);
        const album = await response.json();
        assert.equal(album.status, 'listened');
        assert.equal(album.artistId, 4);
        assert.equal(album.rating, 10);
    });

    it('keeps the release year in line with a new release date', async (t) => {
        mockSelect(t, new Map([[albumsTable, [makeAlbum({ releaseYear: 2026 })]]]));
        const updates = mockUpdate(t, (values) => makeAlbum(values));

        const response = await app.request('/albums/1', jsonRequest('PATCH', { releaseDate: '2025-11-25' }));

        assert.equal(response.status, 200);
        assert.deepEqual(updates, [{ releaseDate: '2025-11-25', releaseYear: 2025 }]);
    });

    it('rejects invalid album details', async (t) => {
        mockSelect(t, new Map([[albumsTable, [makeAlbum()]]]));

        for (const body of [
            {},
            { status: 'heard' },
            { type: 'mixtape' },
            { releaseDate: '25.11.2026' },
            { artistId: -1 },
        ]) {
            const response = await app.request('/albums/1', jsonRequest('PATCH', body));
            assert.equal(response.status, 400, JSON.stringify(body));
        }
    });

    it('returns 404 when updating an unknown album', async (t) => {
        mockSelect(t, new Map());

        const response = await app.request('/albums/99', jsonRequest('PATCH', { status: 'listening' }));

        assert.equal(response.status, 404);
    });

    it('rates a track and removes the rating again', async (t) => {
        const updates = mockUpdate(t, (values) => makeTrack(values));

        const rated = await app.request('/albums/1/tracks/1', jsonRequest('PATCH', { rating: 9 }));
        const unrated = await app.request('/albums/1/tracks/1', jsonRequest('PATCH', { rating: null }));

        assert.equal(rated.status, 200);
        assert.equal((await rated.json()).rating, 9);
        assert.equal(unrated.status, 200);
        // A new rating also takes back a skip.
        assert.deepEqual(updates, [{ rating: 9, skipped: false }, { rating: null, skipped: false }]);
    });

    it('skips a track', async (t) => {
        const updates = mockUpdate(t, (values) => makeTrack(values));

        const response = await app.request('/albums/1/tracks/1', jsonRequest('PATCH', { rating: null, skipped: true }));

        assert.equal(response.status, 200);
        assert.equal((await response.json()).skipped, true);
        assert.deepEqual(updates, [{ rating: null, skipped: true }]);
    });

    it('rejects a skipped track with a rating', async (t) => {
        mockUpdate(t, () => {
            throw new Error('A skipped track must not get a rating.');
        });

        const response = await app.request('/albums/1/tracks/1', jsonRequest('PATCH', { rating: 7, skipped: true }));

        assert.equal(response.status, 400);
    });

    it('rejects ratings outside 1 to 10', async (t) => {
        mockUpdate(t, () => {
            throw new Error('An invalid rating must not be saved.');
        });

        for (const rating of [0, 11, 7.5, '9']) {
            const response = await app.request('/albums/1/tracks/1', jsonRequest('PATCH', { rating }));
            assert.equal(response.status, 400, String(rating));
        }
    });

    it('returns 404 for a track of another album', async (t) => {
        mockUpdate(t, () => undefined);

        const response = await app.request('/albums/2/tracks/1', jsonRequest('PATCH', { rating: 9 }));

        assert.equal(response.status, 404);
    });

    it('deletes a track', async (t) => {
        mockDelete(t, [{ id: 3 }]);

        const response = await app.request('/albums/1/tracks/3', { method: 'DELETE' });

        assert.equal(response.status, 204);
    });

    it('returns 404 when deleting an unknown track', async (t) => {
        mockDelete(t, []);

        const response = await app.request('/albums/1/tracks/99', { method: 'DELETE' });

        assert.equal(response.status, 404);
    });

    it('deletes an album', async (t) => {
        mockDelete(t, [{ id: 1 }]);

        const response = await app.request('/albums/1', { method: 'DELETE' });

        assert.equal(response.status, 204);
    });

    it('returns 404 when deleting an unknown album', async (t) => {
        mockDelete(t, []);

        const response = await app.request('/albums/99', { method: 'DELETE' });

        assert.equal(response.status, 404);
    });
});

describe('artist discography', () => {
    const channel = {
        id: 2,
        artistId: 1,
        name: 'tripleS official',
        url: 'https://www.youtube.com/@triplescosmos/videos',
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
    };

    it('lists the releases and marks the ones already imported', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');
        mockSelect(t, new Map<unknown, unknown[]>([
            [artistsTable, [{ id: 1 }]],
            [youtubeChannelsTable, [channel]],
            [albumsTable, [{ browseId: ALBUM_BROWSE_ID }]],
        ]));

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

        const response = await app.request('/artists/1/discography');

        assert.equal(response.status, 200);
        assert.equal(channelLookup?.searchParams.get('forHandle'), '@triplescosmos');
        const { releases } = await response.json();
        assert.equal(releases.length, 37);
        assert.deepEqual(
            releases.filter((release: { imported: boolean }) => release.imported).map((release: { browseId: string }) => release.browseId),
            [ALBUM_BROWSE_ID],
        );
    });

    it('asks for a YouTube channel when the artist has none', async (t) => {
        mockSelect(t, new Map([[artistsTable, [{ id: 1 }]]]));

        const response = await app.request('/artists/1/discography');

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), {
            error: 'Add a YouTube channel to this artist to load its releases.',
        });
    });

    it('reports a handle that cannot be resolved without an API key', async (t) => {
        setYouTubeApiKey(t, undefined);
        mockSelect(t, new Map<unknown, unknown[]>([
            [artistsTable, [{ id: 1 }]],
            [youtubeChannelsTable, [channel]],
        ]));
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('No request is possible without a channel ID.');
        });

        const response = await app.request('/artists/1/discography');

        assert.equal(response.status, 502);
        assert.deepEqual(await response.json(), {
            error: 'Could not find the YouTube channel ID of this artist.',
        });
    });

    it('returns 404 for an unknown artist', async (t) => {
        mockSelect(t, new Map());

        const response = await app.request('/artists/99/discography');

        assert.equal(response.status, 404);
    });
});
