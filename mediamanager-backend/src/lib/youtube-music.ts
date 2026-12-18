// Client for the unofficial YouTube Music API (the one music.youtube.com uses itself).
// It needs no key and has no quota, but its format is undocumented and may change.
// The parsers are tested against saved responses in ./fixtures/youtube-music/.

const BROWSE_URL = 'https://music.youtube.com/youtubei/v1/browse?prettyPrint=false';

// Fixed English labels keep "Album", "EP", "Single" and shelf titles predictable.
const CLIENT_CONTEXT = {
    client: {
        clientName: 'WEB_REMIX',
        clientVersion: '1.20241127.01.00',
        hl: 'en',
    },
};

export type ReleaseType = 'album' | 'ep' | 'single';

export type AlbumLink =
    | { kind: 'playlist'; playlistId: string }
    | { kind: 'album'; browseId: string };

export type YouTubeMusicTrack = {
    position: number;
    title: string;
    videoId: string;
    durationSeconds: number | null;
    /** An official music video (OMV) instead of the audio track with the cover. */
    hasMusicVideo: boolean;
};

export type YouTubeMusicAlbum = {
    browseId: string;
    playlistId: string | null;
    title: string;
    type: ReleaseType;
    releaseYear: number;
    artistName: string;
    artistChannelId: string | null;
    coverUrl: string | null;
    tracks: YouTubeMusicTrack[];
};

export type YouTubeMusicRelease = {
    browseId: string;
    title: string;
    type: ReleaseType;
    releaseYear: number | null;
    coverUrl: string | null;
};

type DiscographyShelf = {
    defaultType: ReleaseType;
    // Link to the full list behind "More"; missing when the shelf already shows everything.
    more: { browseId: string; params: string } | null;
    releases: YouTubeMusicRelease[];
};

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

// Accepts album playlists (list=OLAK5uy_…) on youtube.com and music.youtube.com,
// and album pages (music.youtube.com/browse/MPREb_…).
export function parseAlbumLink(link: string): AlbumLink | null {
    let url: URL;
    try {
        url = new URL(link);
    } catch {
        return null;
    }

    const hostname = url.hostname.replace(/^(www|m|music)\./, '');
    if (hostname !== 'youtube.com') {
        return null;
    }

    const playlistId = url.searchParams.get('list');
    if (playlistId && /^OLAK5uy_[\w-]+$/.test(playlistId)) {
        return { kind: 'playlist', playlistId };
    }

    const browseId = url.pathname.match(/^\/browse\/(MPREb_[\w-]+)$/)?.[1];
    if (browseId) {
        return { kind: 'album', browseId };
    }

    return null;
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

async function browse(browseId: string, params?: string): Promise<unknown> {
    let response: Response;
    try {
        response = await fetch(BROWSE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Origin': 'https://music.youtube.com',
                'User-Agent': 'Mozilla/5.0',
            },
            body: JSON.stringify({ context: CLIENT_CONTEXT, browseId, params }),
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new Error('YouTube Music request failed.');
    }
    if (!response.ok) {
        throw new Error(`YouTube Music request failed (${response.status}).`);
    }
    return response.json();
}

// Album playlists (OLAK5uy_…) only list the tracks; the album page has the details.
export async function resolveAlbumFromPlaylist(playlistId: string): Promise<string> {
    // "VL" prefix = open the playlist page.
    const response = await browse(`VL${playlistId}`);
    const browseId = parseAlbumBrowseIdFromPlaylist(response);
    if (!browseId) {
        throw new Error('This playlist is not a YouTube Music album.');
    }
    return browseId;
}

export async function fetchAlbum(browseId: string): Promise<YouTubeMusicAlbum> {
    const response = await browse(browseId);
    return parseAlbumResponse(browseId, response);
}

// Takes an already parsed link, so the route can reject bad URLs with a 400
// before any request to YouTube Music is made.
export async function fetchAlbumByLink(link: AlbumLink): Promise<YouTubeMusicAlbum> {
    if (link.kind === 'album') {
        return fetchAlbum(link.browseId);
    }
    const browseId = await resolveAlbumFromPlaylist(link.playlistId);
    return fetchAlbum(browseId);
}

// Returns albums first, then singles and EPs, as YouTube Music lists them.
export async function fetchDiscography(channelId: string): Promise<YouTubeMusicRelease[]> {
    const artistPage = await browse(channelId);
    const shelves = parseDiscographyShelves(artistPage);

    const releases: YouTubeMusicRelease[] = [];
    for (const shelf of shelves) {
        if (shelf.more) {
            const fullList = await browse(shelf.more.browseId, shelf.more.params);
            releases.push(...parseReleaseItems(fullList, shelf.defaultType));
        } else {
            releases.push(...shelf.releases);
        }
    }
    return releases;
}

// ---------------------------------------------------------------------------
// Parsers (exported for tests)
// ---------------------------------------------------------------------------

export function parseAlbumBrowseIdFromPlaylist(response: unknown): string | null {
    const shelf = findFirst(response, 'musicPlaylistShelfRenderer');
    // Every track links to its album page.
    for (const endpoint of findAll(shelf, 'browseEndpoint')) {
        const browseId = endpoint.browseId;
        if (typeof browseId === 'string' && browseId.startsWith('MPREb_')) {
            return browseId;
        }
    }
    return null;
}

export function parseAlbumResponse(browseId: string, response: unknown): YouTubeMusicAlbum {
    const header = findFirst(response, 'musicResponsiveHeaderRenderer');
    if (!header) {
        throw new Error('YouTube Music returned no album data.');
    }

    const title = readText(header.title);
    if (!title) {
        throw new Error('YouTube Music returned an album without a title.');
    }

    // Subtitle looks like "Album • 2026".
    const subtitleParts = readTextParts(header.subtitle);
    const releaseYear = parseYear(subtitleParts);
    if (releaseYear === null) {
        throw new Error('YouTube Music returned an album without a release year.');
    }

    const artistName = readText(header.straplineTextOne);
    if (!artistName) {
        throw new Error('YouTube Music returned an album without an artist.');
    }

    const artistEndpoint = findFirst(header.straplineTextOne, 'browseEndpoint');
    const artistChannelId = typeof artistEndpoint?.browseId === 'string'
        ? artistEndpoint.browseId
        : null;

    return {
        browseId,
        playlistId: parseAlbumPlaylistId(response),
        title,
        type: parseReleaseType(subtitleParts, 'album'),
        releaseYear,
        artistName,
        artistChannelId,
        coverUrl: readLargestThumbnailUrl(header.thumbnail),
        tracks: parseAlbumTracks(response),
    };
}

export function parseDiscographyShelves(artistPage: unknown): DiscographyShelf[] {
    const shelves: DiscographyShelf[] = [];

    for (const shelf of findAll(artistPage, 'musicCarouselShelfRenderer')) {
        const header = findFirst(shelf.header, 'musicCarouselShelfBasicHeaderRenderer');
        const shelfTitle = readText(header?.title);

        let defaultType: ReleaseType;
        if (shelfTitle === 'Albums') {
            defaultType = 'album';
        } else if (shelfTitle === 'Singles & EPs' || shelfTitle === 'Singles') {
            defaultType = 'single';
        } else {
            // Videos, playlists, similar artists, … are not releases.
            continue;
        }

        const moreEndpoint = findFirst(header?.moreContentButton, 'browseEndpoint');
        let more: DiscographyShelf['more'] = null;
        if (typeof moreEndpoint?.browseId === 'string' && typeof moreEndpoint.params === 'string') {
            more = { browseId: moreEndpoint.browseId, params: moreEndpoint.params };
        }

        shelves.push({
            defaultType,
            more,
            releases: parseReleaseItems(shelf, defaultType),
        });
    }

    return shelves;
}

// Release cards (album covers) on an artist page or a full discography list.
export function parseReleaseItems(node: unknown, defaultType: ReleaseType): YouTubeMusicRelease[] {
    const releases: YouTubeMusicRelease[] = [];

    for (const item of findAll(node, 'musicTwoRowItemRenderer')) {
        const endpoint = findFirst(item.navigationEndpoint, 'browseEndpoint');
        const browseId = endpoint?.browseId;
        if (typeof browseId !== 'string' || !browseId.startsWith('MPREb_')) {
            continue;
        }

        const title = readText(item.title);
        if (!title) {
            continue;
        }

        // "Single • 2026" in full lists, only "2026" on the artist page's album shelf.
        const subtitleParts = readTextParts(item.subtitle);
        releases.push({
            browseId,
            title,
            type: parseReleaseType(subtitleParts, defaultType),
            releaseYear: parseYear(subtitleParts),
            coverUrl: readLargestThumbnailUrl(item.thumbnailRenderer),
        });
    }

    return releases;
}

function parseAlbumTracks(response: unknown): YouTubeMusicTrack[] {
    const shelf = findFirst(response, 'musicShelfRenderer');
    const tracks: YouTubeMusicTrack[] = [];

    findAll(shelf, 'musicResponsiveListItemRenderer').forEach((item, index) => {
        // Tracks that are unavailable in our region have no video ID.
        const videoId = isRecord(item.playlistItemData) ? item.playlistItemData.videoId : null;
        if (typeof videoId !== 'string') {
            return;
        }

        const columns = Array.isArray(item.flexColumns) ? item.flexColumns : [];
        const title = readText(findFirst(columns[0], 'text'));
        if (!title) {
            return;
        }

        const fixedColumns = Array.isArray(item.fixedColumns) ? item.fixedColumns : [];
        const trackNumber = Number(readText(item.index));

        tracks.push({
            position: Number.isSafeInteger(trackNumber) && trackNumber > 0 ? trackNumber : index + 1,
            title,
            videoId,
            durationSeconds: parseDuration(readText(findFirst(fixedColumns[0], 'text'))),
            hasMusicVideo: readMusicVideoType(columns[0]) === 'MUSIC_VIDEO_TYPE_OMV',
        });
    });

    return tracks;
}

// The title links to the track's video: "OMV" is an official music video, "ATV" the
// audio track with the cover. Usually only the title songs of an album have one.
function readMusicVideoType(titleColumn: unknown): string | null {
    const config = findFirst(titleColumn, 'watchEndpointMusicConfig');
    if (typeof config?.musicVideoType === 'string') {
        return config.musicVideoType;
    }
    return null;
}

function parseAlbumPlaylistId(response: unknown): string | null {
    const microformat = findFirst(response, 'microformatDataRenderer');
    if (typeof microformat?.urlCanonical !== 'string') {
        return null;
    }
    try {
        return new URL(microformat.urlCanonical).searchParams.get('list');
    } catch {
        return null;
    }
}

function parseReleaseType(parts: string[], fallback: ReleaseType): ReleaseType {
    for (const part of parts) {
        if (part === 'Album') return 'album';
        if (part === 'EP') return 'ep';
        if (part === 'Single') return 'single';
    }
    return fallback;
}

function parseYear(parts: string[]): number | null {
    const year = parts.find((part) => /^\d{4}$/.test(part));
    return year ? Number(year) : null;
}

// "2:42" → 162, "1:02:03" → 3723
export function parseDuration(text: string): number | null {
    if (!/^\d+(:\d{2}){1,2}$/.test(text)) {
        return null;
    }
    let seconds = 0;
    for (const part of text.split(':')) {
        seconds = seconds * 60 + Number(part);
    }
    return seconds;
}

// ---------------------------------------------------------------------------
// JSON helpers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Collects every object stored under `key`, at any depth.
function findAll(node: unknown, key: string): Record<string, unknown>[] {
    const results: Record<string, unknown>[] = [];

    function visit(value: unknown) {
        if (Array.isArray(value)) {
            value.forEach(visit);
            return;
        }
        if (!isRecord(value)) {
            return;
        }
        for (const [childKey, child] of Object.entries(value)) {
            if (childKey === key && isRecord(child)) {
                results.push(child);
            }
            visit(child);
        }
    }

    visit(node);
    return results;
}

function findFirst(node: unknown, key: string): Record<string, unknown> | null {
    return findAll(node, key)[0] ?? null;
}

// Texts are split into "runs", e.g. [{ text: 'Album' }, { text: ' • ' }, { text: '2026' }].
// YouTube Music sometimes sends a character as an HTML entity instead of the character itself,
// e.g. the song "⟡" of tripleS' EVOLution as "&#10209;". Only numeric entities have been seen.
function decodeNumericEntities(text: string): string {
    return text.replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (entity, code: string) => {
        let codePoint = Number.parseInt(code, 10);
        if (code[0] === 'x' || code[0] === 'X') {
            codePoint = Number.parseInt(code.slice(1), 16);
        }
        // Not a real character: keep the text as YouTube sent it.
        if (codePoint > 0x10ffff) {
            return entity;
        }
        return String.fromCodePoint(codePoint);
    });
}

function readTextParts(node: unknown): string[] {
    if (!isRecord(node) || !Array.isArray(node.runs)) {
        return [];
    }
    const parts: string[] = [];
    for (const run of node.runs) {
        if (isRecord(run) && typeof run.text === 'string') {
            parts.push(decodeNumericEntities(run.text));
        }
    }
    return parts;
}

function readText(node: unknown): string {
    return readTextParts(node).join('').trim();
}

function readLargestThumbnailUrl(node: unknown): string | null {
    const thumbnail = findFirst(node, 'thumbnail');
    if (!thumbnail || !Array.isArray(thumbnail.thumbnails)) {
        return null;
    }
    // YouTube lists thumbnails from small to large.
    const largest = thumbnail.thumbnails.at(-1);
    return isRecord(largest) && typeof largest.url === 'string' ? largest.url : null;
}
