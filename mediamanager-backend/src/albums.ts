import { Hono, type Context } from 'hono';
import { and, asc, eq } from 'drizzle-orm';
import { db } from './db/index.js';
import { albumsTable, albumTracksTable, artistsTable } from './db/schema.js';
import { isDateOnly } from './lib/youtube.js';
import { fetchYouTubeDataApiReleaseDate } from './lib/youtube-data-api.js';
import {
    fetchAlbum,
    parseAlbumLink,
    resolveAlbumFromPlaylist,
    type AlbumLink,
    type YouTubeMusicAlbum,
} from './lib/youtube-music.js';

const app = new Hono();

const albumStatuses = ['to-listen', 'listening', 'listened'] as const;
const releaseTypes = ['album', 'ep', 'single'] as const;

type AlbumStatus = typeof albumStatuses[number];
type ReleaseType = typeof releaseTypes[number];
type Album = typeof albumsTable.$inferSelect;
type AlbumTrack = typeof albumTracksTable.$inferSelect;

type CreateAlbumInput = {
    link: AlbumLink;
    artistId: number | null;
};

type AlbumUpdateInput = {
    status?: AlbumStatus;
    type?: ReleaseType;
    releaseDate?: string | null;
    artistId?: number | null;
};

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

// Average of all rated tracks with one decimal; unrated tracks are ignored.
export function calculateAlbumRating(tracks: Array<{ rating: number | null }>): number | null {
    const ratings: number[] = [];
    for (const track of tracks) {
        if (track.rating !== null) {
            ratings.push(track.rating);
        }
    }
    if (ratings.length === 0) {
        return null;
    }

    const sum = ratings.reduce((total, rating) => total + rating, 0);
    // Multiply before dividing, so e.g. 149 / 20 = 7.45 rounds to 7.5 and not 7.4.
    return Math.round((sum * 10) / ratings.length) / 10;
}

// Adds the album's tracks and the values derived from them.
export function toAlbumDto(album: Album, allTracks: AlbumTrack[]) {
    const tracks = allTracks
        .filter((track) => track.albumId === album.id)
        .sort((first, second) => first.position - second.position);

    let totalDurationSeconds = 0;
    for (const track of tracks) {
        totalDurationSeconds += track.durationSeconds ?? 0;
    }

    return {
        ...album,
        tracks,
        trackCount: tracks.length,
        totalDurationSeconds,
        rating: calculateAlbumRating(tracks),
    };
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

function parseId(value: string | undefined): number | null {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function isArtistId(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

async function readJson(context: Context): Promise<unknown> {
    try {
        return await context.req.json();
    } catch {
        return null;
    }
}

// Either { url } (album or playlist link) or { browseId } from an artist's discography.
function getCreateAlbumInput(body: unknown): CreateAlbumInput | null {
    if (!body || typeof body !== 'object') {
        return null;
    }
    const input = body as Record<string, unknown>;

    let artistId: number | null = null;
    if (input.artistId !== undefined && input.artistId !== null) {
        if (!isArtistId(input.artistId)) {
            return null;
        }
        artistId = input.artistId;
    }

    if (typeof input.url === 'string') {
        const link = parseAlbumLink(input.url.trim());
        return link ? { link, artistId } : null;
    }

    if (typeof input.browseId === 'string' && /^MPREb_[\w-]+$/.test(input.browseId)) {
        return { link: { kind: 'album', browseId: input.browseId }, artistId };
    }

    return null;
}

// Only the fields that are sent are changed.
function getAlbumUpdateInput(body: unknown): AlbumUpdateInput | null {
    if (!body || typeof body !== 'object') {
        return null;
    }
    const input = body as Record<string, unknown>;
    const update: AlbumUpdateInput = {};

    if (input.status !== undefined) {
        if (!albumStatuses.some((status) => status === input.status)) return null;
        update.status = input.status as AlbumStatus;
    }
    if (input.type !== undefined) {
        if (!releaseTypes.some((type) => type === input.type)) return null;
        update.type = input.type as ReleaseType;
    }
    if (input.releaseDate !== undefined) {
        if (input.releaseDate !== null && !isDateOnly(input.releaseDate)) return null;
        update.releaseDate = input.releaseDate;
    }
    if (input.artistId !== undefined) {
        if (input.artistId !== null && !isArtistId(input.artistId)) return null;
        update.artistId = input.artistId;
    }

    if (Object.keys(update).length === 0) {
        return null;
    }
    return update;
}

function getTrackRating(body: unknown): { rating: number | null } | null {
    if (!body || typeof body !== 'object' || !('rating' in body)) {
        return null;
    }
    const rating = body.rating;
    if (rating === null) {
        return { rating: null };
    }
    if (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 10) {
        return { rating };
    }
    return null;
}

// ---------------------------------------------------------------------------
// Database helpers
// ---------------------------------------------------------------------------

async function artistExists(artistId: number): Promise<boolean> {
    const [artist] = await db
        .select({ id: artistsTable.id })
        .from(artistsTable)
        .where(eq(artistsTable.id, artistId))
        .limit(1);
    return Boolean(artist);
}

async function findAlbum(id: number): Promise<Album | null> {
    const [album] = await db
        .select()
        .from(albumsTable)
        .where(eq(albumsTable.id, id))
        .limit(1);
    return album ?? null;
}

async function findAlbumTracks(albumId: number): Promise<AlbumTrack[]> {
    return db
        .select()
        .from(albumTracksTable)
        .where(eq(albumTracksTable.albumId, albumId));
}

async function loadAlbumFromYouTubeMusic(link: AlbumLink): Promise<YouTubeMusicAlbum> {
    if (link.kind === 'album') {
        return fetchAlbum(link.browseId);
    }
    const browseId = await resolveAlbumFromPlaylist(link.playlistId);
    return fetchAlbum(browseId);
}

// The exact date is a nice extra; the album is saved with its year without it.
async function loadReleaseDate(album: YouTubeMusicAlbum): Promise<string | null> {
    try {
        return await fetchYouTubeDataApiReleaseDate(album.tracks.map((track) => track.videoId));
    } catch (error) {
        console.error('Could not fetch the album release date through the YouTube Data API:', error);
        return null;
    }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get('/', async (context) => {
    try {
        const [albums, tracks] = await Promise.all([
            db.select().from(albumsTable).orderBy(asc(albumsTable.id)),
            db.select().from(albumTracksTable),
        ]);
        return context.json({
            albums: albums.map((album) => toAlbumDto(album, tracks)),
        });
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.get('/:id', async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Album not found.' }, 404);
    }

    try {
        const album = await findAlbum(id);
        if (!album) {
            return context.json({ error: 'Album not found.' }, 404);
        }
        return context.json(toAlbumDto(album, await findAlbumTracks(id)));
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.post('/', async (context) => {
    const input = getCreateAlbumInput(await readJson(context));
    if (!input) {
        return context.json({ error: 'Please provide a YouTube Music album link.' }, 400);
    }

    try {
        if (input.artistId !== null && !await artistExists(input.artistId)) {
            return context.json({ error: 'The selected artist does not exist.' }, 404);
        }
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }

    let album: YouTubeMusicAlbum;
    try {
        album = await loadAlbumFromYouTubeMusic(input.link);
    } catch (error) {
        console.error('Could not load the album from YouTube Music:', error);
        const message = error instanceof Error ? error.message : 'YouTube Music request failed.';
        return context.json({ error: `Could not load the album from YouTube Music. ${message}` }, 502);
    }

    const releaseDate = await loadReleaseDate(album);

    try {
        const savedAlbum = await db.transaction(async (transaction) => {
            const [newAlbum] = await transaction
                .insert(albumsTable)
                .values({
                    artistId: input.artistId,
                    artistName: album.artistName,
                    youtubeArtistChannelId: album.artistChannelId,
                    title: album.title,
                    type: album.type,
                    releaseDate,
                    // The exact date wins if both are known, so year and date always match.
                    releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) : album.releaseYear,
                    coverUrl: album.coverUrl,
                    youtubeBrowseId: album.browseId,
                    youtubePlaylistId: album.playlistId,
                })
                // Different playlist links can lead to the same album.
                .onConflictDoNothing({ target: albumsTable.youtubeBrowseId })
                .returning();
            if (!newAlbum) {
                return null;
            }

            let newTracks: AlbumTrack[] = [];
            if (album.tracks.length > 0) {
                newTracks = await transaction
                    .insert(albumTracksTable)
                    .values(album.tracks.map((track) => ({
                        albumId: newAlbum.id,
                        position: track.position,
                        title: track.title,
                        videoId: track.videoId,
                        durationSeconds: track.durationSeconds,
                    })))
                    .returning();
            }
            return toAlbumDto(newAlbum, newTracks);
        });

        if (!savedAlbum) {
            return context.json({ error: 'This album has already been added.' }, 409);
        }
        return context.json(savedAlbum, 201);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.patch('/:id', async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Album not found.' }, 404);
    }

    const input = getAlbumUpdateInput(await readJson(context));
    if (!input) {
        return context.json({ error: 'Please provide valid album details.' }, 400);
    }

    try {
        const album = await findAlbum(id);
        if (!album) {
            return context.json({ error: 'Album not found.' }, 404);
        }

        // Like videos: a listened album must belong to an artist.
        const nextStatus = input.status ?? album.status;
        const nextArtistId = input.artistId !== undefined ? input.artistId : album.artistId;
        if (nextStatus === 'listened' && nextArtistId === null) {
            return context.json({ error: 'An artist is required when an album is marked as listened.' }, 400);
        }
        if (typeof input.artistId === 'number' && !await artistExists(input.artistId)) {
            return context.json({ error: 'The selected artist does not exist.' }, 404);
        }

        const changes: Partial<Album> = { ...input };
        if (input.releaseDate) {
            changes.releaseYear = Number(input.releaseDate.slice(0, 4));
        }

        const [updatedAlbum] = await db
            .update(albumsTable)
            .set(changes)
            .where(eq(albumsTable.id, id))
            .returning();
        if (!updatedAlbum) {
            return context.json({ error: 'Album not found.' }, 404);
        }

        return context.json(toAlbumDto(updatedAlbum, await findAlbumTracks(id)));
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.delete('/:id', async (context) => {
    const id = parseId(context.req.param('id'));
    if (id === null) {
        return context.json({ error: 'Album not found.' }, 404);
    }

    try {
        // Tracks are deleted by the database (onDelete: 'cascade').
        const [deletedAlbum] = await db
            .delete(albumsTable)
            .where(eq(albumsTable.id, id))
            .returning({ id: albumsTable.id });
        if (!deletedAlbum) {
            return context.json({ error: 'Album not found.' }, 404);
        }
        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.patch('/:id/tracks/:trackId', async (context) => {
    const albumId = parseId(context.req.param('id'));
    const trackId = parseId(context.req.param('trackId'));
    if (albumId === null || trackId === null) {
        return context.json({ error: 'Track not found.' }, 404);
    }

    const input = getTrackRating(await readJson(context));
    if (!input) {
        return context.json({ error: 'Please provide a rating from 1 to 10, or null.' }, 400);
    }

    try {
        const [updatedTrack] = await db
            .update(albumTracksTable)
            .set({ rating: input.rating })
            .where(and(eq(albumTracksTable.id, trackId), eq(albumTracksTable.albumId, albumId)))
            .returning();
        if (!updatedTrack) {
            return context.json({ error: 'Track not found.' }, 404);
        }
        return context.json(updatedTrack);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

app.delete('/:id/tracks/:trackId', async (context) => {
    const albumId = parseId(context.req.param('id'));
    const trackId = parseId(context.req.param('trackId'));
    if (albumId === null || trackId === null) {
        return context.json({ error: 'Track not found.' }, 404);
    }

    try {
        const [deletedTrack] = await db
            .delete(albumTracksTable)
            .where(and(eq(albumTracksTable.id, trackId), eq(albumTracksTable.albumId, albumId)))
            .returning({ id: albumTracksTable.id });
        if (!deletedTrack) {
            return context.json({ error: 'Track not found.' }, 404);
        }
        return context.body(null, 204);
    } catch {
        return context.json({ error: 'The database is unavailable.' }, 503);
    }
});

export default app;
