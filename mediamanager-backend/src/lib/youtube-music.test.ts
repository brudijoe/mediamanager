import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it, type TestContext } from 'node:test';
import {
    fetchAlbumByLink,
    fetchDiscography,
    parseAlbumBrowseIdFromPlaylist,
    parseAlbumLink,
    parseAlbumResponse,
    parseDiscographyShelves,
    parseDuration,
    parseReleaseItems,
} from './youtube-music.js';
import { fetchYouTubeDataApiReleaseDate, parseReleasedOnDate } from './youtube-data-api.js';

// Real (trimmed) responses for tripleS – <LOVE&POP> pt.1, saved on 2026-12-06.
function loadFixture(name: string): unknown {
    const file = new URL(`./fixtures/youtube-music/${name}.json`, import.meta.url);
    return JSON.parse(readFileSync(file, 'utf-8'));
}

const ALBUM_BROWSE_ID = 'MPREb_WeIqZ7U4ro3';
const ALBUM_PLAYLIST_ID = 'OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo';
const ARTIST_CHANNEL_ID = 'UCn33sVkKks4vU4CbOXXmjQA';

// Sets or removes the YouTube Data API key for one test.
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

// Records the browseId/params of every YouTube Music request and answers with fixtures.
function mockYouTubeMusic(
    t: TestContext,
    respond: (browseId: string, params: string | undefined) => unknown,
) {
    const requests: Array<{ browseId: string; params: string | undefined }> = [];
    t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        requests.push({ browseId: body.browseId, params: body.params });
        return Response.json(respond(body.browseId, body.params));
    });
    return requests;
}

describe('parseAlbumLink', () => {
    it('accepts album playlist links from YouTube and YouTube Music', () => {
        const expected = { kind: 'playlist', playlistId: ALBUM_PLAYLIST_ID };
        assert.deepEqual(parseAlbumLink(`https://music.youtube.com/playlist?list=${ALBUM_PLAYLIST_ID}`), expected);
        assert.deepEqual(parseAlbumLink(`https://www.youtube.com/watch?v=gFyymeY7-7A&list=${ALBUM_PLAYLIST_ID}`), expected);
        assert.deepEqual(parseAlbumLink(`https://youtube.com/playlist?list=${ALBUM_PLAYLIST_ID}`), expected);
    });

    it('accepts album page links', () => {
        assert.deepEqual(
            parseAlbumLink(`https://music.youtube.com/browse/${ALBUM_BROWSE_ID}`),
            { kind: 'album', browseId: ALBUM_BROWSE_ID },
        );
    });

    it('rejects links that are not albums', () => {
        // Normal user playlists start with "PL" and are not albums.
        assert.equal(parseAlbumLink('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG'), null);
        assert.equal(parseAlbumLink('https://www.youtube.com/watch?v=gFyymeY7-7A'), null);
        assert.equal(parseAlbumLink(`https://example.com/playlist?list=${ALBUM_PLAYLIST_ID}`), null);
        assert.equal(parseAlbumLink('not a link'), null);
    });
});

describe('YouTube Music parsers', () => {
    it('finds the album page of an album playlist', () => {
        assert.equal(parseAlbumBrowseIdFromPlaylist(loadFixture('album-playlist')), ALBUM_BROWSE_ID);
        assert.equal(parseAlbumBrowseIdFromPlaylist({}), null);
    });

    it('reads album details and tracks', () => {
        const album = parseAlbumResponse(ALBUM_BROWSE_ID, loadFixture('album'));

        assert.equal(album.browseId, ALBUM_BROWSE_ID);
        assert.equal(album.playlistId, ALBUM_PLAYLIST_ID);
        assert.equal(album.title, '<LOVE&POP> pt.1');
        assert.equal(album.type, 'album');
        assert.equal(album.releaseYear, 2026);
        assert.equal(album.artistName, 'tripleS');
        assert.equal(album.artistChannelId, ARTIST_CHANNEL_ID);
        assert.match(album.coverUrl ?? '', /^https:\/\/yt3\.googleusercontent\.com\/.+=w544-h544/);

        assert.deepEqual(
            album.tracks.map((track) => [track.position, track.title, track.durationSeconds]),
            [
                [1, "Sad Girls Schemin'", 162],
                [2, 'Peer', 61],
                [3, 'Baby Flower', 188],
                [4, 'Type of Girl', 189],
                [5, 'Sleek', 151],
                [6, 'I Like That', 136],
                [7, 'Me Myself Mode', 139],
            ],
        );
        assert.equal(album.tracks[0].videoId, 'gFyymeY7-7A');
    });

    it('decodes characters that YouTube Music sends as HTML entities', () => {
        // tripleS – EVOLution: the first song "⟡" arrives as "&#10209;".
        const response = loadFixture('album') as { contents: unknown };
        const text = JSON.stringify(response)
            .replace(`"text":"Sad Girls Schemin'"`, '"text":"&#10209;"')
            .replace('"text":"Peer"', '"text":"Peer &#x27E1; &#99999999;"');
        const album = parseAlbumResponse(ALBUM_BROWSE_ID, JSON.parse(text));

        assert.equal(album.tracks[0].title, '⟡');
        // Hex works too; a number that is no character stays as it was.
        assert.equal(album.tracks[1].title, 'Peer ⟡ &#99999999;');
    });

    it('marks the tracks that have an official music video', () => {
        const album = parseAlbumResponse(ALBUM_BROWSE_ID, loadFixture('album'));

        const withMusicVideo = album.tracks.filter((track) => track.hasMusicVideo).map((track) => track.title);
        // Only the title song has a music video; the other tracks are audio with the cover.
        assert.deepEqual(withMusicVideo, ['Baby Flower']);
    });

    it('rejects responses without album data', () => {
        assert.throws(() => parseAlbumResponse(ALBUM_BROWSE_ID, {}), /no album data/);
    });

    it('finds the album and single shelves on an artist page', () => {
        const shelves = parseDiscographyShelves(loadFixture('artist'));

        assert.deepEqual(
            shelves.map((shelf) => [shelf.defaultType, shelf.more?.browseId]),
            [
                ['album', `MPAD${ARTIST_CHANNEL_ID}`],
                ['single', `MPAD${ARTIST_CHANNEL_ID}`],
            ],
        );
        // Both shelves open the same page, only the params differ.
        assert.notEqual(shelves[0].more?.params, shelves[1].more?.params);
    });

    it('reads the full album list', () => {
        const releases = parseReleaseItems(loadFixture('discography-albums'), 'album');

        assert.equal(releases.length, 11);
        assert.deepEqual(releases[0], {
            browseId: ALBUM_BROWSE_ID,
            title: '<LOVE&POP> pt.1',
            type: 'album',
            releaseYear: 2026,
            coverUrl: releases[0].coverUrl,
        });
        assert.match(releases[0].coverUrl ?? '', /^https:\/\/yt3\.googleusercontent\.com\//);
        assert.equal(releases.at(-1)?.title, 'ASSEMBLE');
        assert.equal(releases.at(-1)?.releaseYear, 2023);
    });

    it('tells singles and EPs apart', () => {
        const releases = parseReleaseItems(loadFixture('discography-singles'), 'single');

        assert.equal(releases.length, 26);
        assert.equal(releases.filter((release) => release.type === 'single').length, 22);
        assert.deepEqual(
            releases.filter((release) => release.type === 'ep').map((release) => release.title),
            [
                'msnz <Beyond Beauty>',
                '+(KR) ystal Eyes <AESTHETIC>',
                'Acid Angel from Asia <ACCESS>',
                '<Baby Flower City Remixes>',
            ],
        );
    });

    it('parses track durations', () => {
        assert.equal(parseDuration('2:42'), 162);
        assert.equal(parseDuration('1:02:03'), 3723);
        assert.equal(parseDuration(''), null);
        assert.equal(parseDuration('2 minutes'), null);
    });
});

describe('YouTube Music requests', () => {
    it('loads an album from a playlist in two steps', async (t) => {
        const requests = mockYouTubeMusic(t, (browseId) => {
            if (browseId === `VL${ALBUM_PLAYLIST_ID}`) return loadFixture('album-playlist');
            if (browseId === ALBUM_BROWSE_ID) return loadFixture('album');
            throw new Error(`Unexpected request for ${browseId}`);
        });

        const album = await fetchAlbumByLink({ kind: 'playlist', playlistId: ALBUM_PLAYLIST_ID });

        assert.equal(album.title, '<LOVE&POP> pt.1');
        assert.equal(album.tracks.length, 7);
        assert.deepEqual(requests.map((request) => request.browseId), [`VL${ALBUM_PLAYLIST_ID}`, ALBUM_BROWSE_ID]);
    });

    it('loads an album page directly', async (t) => {
        const requests = mockYouTubeMusic(t, () => loadFixture('album'));

        await fetchAlbumByLink({ kind: 'album', browseId: ALBUM_BROWSE_ID });

        assert.deepEqual(requests.map((request) => request.browseId), [ALBUM_BROWSE_ID]);
    });

    it('sends the YouTube Music web client context', async (t) => {
        let request: { url: string; body: any } | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            request = { url: String(input), body: JSON.parse(String(init?.body)) };
            return Response.json(loadFixture('album'));
        });

        await fetchAlbumByLink({ kind: 'album', browseId: ALBUM_BROWSE_ID });

        assert.match(request?.url ?? '', /^https:\/\/music\.youtube\.com\/youtubei\/v1\/browse/);
        assert.equal(request?.body.context.client.clientName, 'WEB_REMIX');
        assert.equal(request?.body.context.client.hl, 'en');
    });

    it('reports a playlist that is not an album', async (t) => {
        mockYouTubeMusic(t, () => ({}));

        await assert.rejects(
            fetchAlbumByLink({ kind: 'playlist', playlistId: ALBUM_PLAYLIST_ID }),
            /not a YouTube Music album/,
        );
    });

    it('reports failed requests', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }));

        await assert.rejects(
            fetchAlbumByLink({ kind: 'album', browseId: ALBUM_BROWSE_ID }),
            /YouTube Music request failed \(500\)/,
        );
    });

    it('loads the full discography of an artist', async (t) => {
        const artistShelves = parseDiscographyShelves(loadFixture('artist'));
        const albumParams = artistShelves[0].more?.params;

        const requests = mockYouTubeMusic(t, (browseId, params) => {
            if (browseId === ARTIST_CHANNEL_ID) return loadFixture('artist');
            if (params === albumParams) return loadFixture('discography-albums');
            return loadFixture('discography-singles');
        });

        const releases = await fetchDiscography(ARTIST_CHANNEL_ID);

        assert.equal(releases.length, 11 + 26);
        assert.equal(releases[0].type, 'album');
        assert.equal(releases[11].type, 'single');
        assert.equal(requests.length, 3);
        assert.equal(requests[0].browseId, ARTIST_CHANNEL_ID);
    });
});

describe('album release date', () => {
    const autoGeneratedDescription = [
        'Provided to YouTube by The Orchard Enterprises',
        '',
        "Sad Girls Schemin' · tripleS · Kurtz",
        '',
        'ᐸLOVE&POPᐳ pt.1',
        '',
        '℗ 2026 MODHAUS',
        '',
        'Released on: 2026-06-01',
        '',
        'Auto-generated by YouTube.',
    ].join('\n');

    it('reads the "Released on" line of auto-generated tracks', () => {
        assert.equal(parseReleasedOnDate(autoGeneratedDescription), '2026-06-01');
        assert.equal(parseReleasedOnDate('tripleS ASSEMBLE26 《LOVE&POP》 pt.1\n2026.06.01 6 PM KST'), null);
        assert.equal(parseReleasedOnDate('Released on: 2026-13-45'), null);
    });

    it('uses the first track that has a release date', async (t) => {
        setYouTubeApiKey(t, 'test-api-key');

        let endpoint: URL | undefined;
        t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
            endpoint = new URL(String(input));
            // Returned out of order: the music video (no date) comes last.
            return Response.json({
                items: [
                    { id: 'trackTwo000', snippet: { description: autoGeneratedDescription.replace('2026-06-01', '2026-06-02') } },
                    { id: 'musicVideo1', snippet: { description: 'Official MV' } },
                ],
            });
        });

        assert.equal(
            await fetchYouTubeDataApiReleaseDate(['musicVideo1', 'trackTwo000']),
            '2026-06-02',
        );
        assert.equal(endpoint?.searchParams.get('id'), 'musicVideo1,trackTwo000');
        assert.equal(endpoint?.searchParams.get('part'), 'snippet');
    });

    it('skips the request without an API key', async (t) => {
        setYouTubeApiKey(t, undefined);
        t.mock.method(globalThis, 'fetch', async () => {
            throw new Error('The API must not be called without a key.');
        });

        assert.equal(await fetchYouTubeDataApiReleaseDate(['gFyymeY7-7A']), null);
    });
});
