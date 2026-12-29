import { Hono } from 'hono';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { db } from './db/index.js';
import { albumsTable, albumTracksTable, artistsTable } from './db/schema.js';
import { findByArtistName } from './lib/artist-name.js';
import { averageRating } from './lib/average-rating.js';
import { MAX_URL_LENGTH, databaseId, dateOnly, idParams, jsonBody } from './lib/validation.js';
import { trackPerformers } from './lib/track-performers.js';
import { youtubeRateLimit } from './lib/rate-limit.js';
import { fetchYouTubeDataApiReleaseDate } from './lib/youtube-data-api.js';
import {
    fetchAlbumByLink,
    parseAlbumLink,
    type AlbumLink,
    type YouTubeMusicAlbum,
} from './lib/youtube-music.js';

const app = new Hono();

const albumStatuses = ['to-listen', 'listening', 'listened'] as const;
const releaseTypes = ['album', 'ep', 'single'] as const;

type Album = typeof albumsTable.$inferSelect;
type AlbumTrack = typeof albumTracksTable.$inferSelect;

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

type ArtistName = { id: number; name: string };

// Albums get their artist only when they are listened (or imported from an artist page), so
// until then the name from YouTube Music has to match.
function findMatchedArtistId(album: Album, artists: ArtistName[]): number | null {
    return album.artistId ?? findByArtistName(artists, album.artistName)?.id ?? null;
}

// Adds the values derived from the track and its album.
function toTrackDto(track: AlbumTrack, album: { artistName: string; matchedArtistId: number | null }, artists: ArtistName[]) {
    return {
        ...track,
        // Not loaded yet (null) shows like "no music video" until the startup backfill ran.
        hasMusicVideo: track.hasMusicVideo === true,
        // From the PC and still open: neither rated nor skipped (ADR 0042).
        isImported: track.fromPc && track.rating === null && !track.skipped,
        performers: trackPerformers(track.title, album, artists),
    };
}

// Adds the album's tracks and the values derived from them.
export function toAlbumDto(album: Album, allTracks: AlbumTrack[], artists: ArtistName[]) {
    const matchedArtistId = findMatchedArtistId(album, artists);
    const tracks = allTracks
        .filter((track) => track.albumId === album.id)
        .sort((first, second) => first.position - second.position)
        .map((track) => toTrackDto(track, { artistName: album.artistName, matchedArtistId }, artists));

    let totalDurationSeconds = 0;
    for (const track of tracks) {
        totalDurationSeconds += track.durationSeconds ?? 0;
    }

    return {
        ...album,
        matchedArtistId,
        tracks,
        trackCount: tracks.length,
        totalDurationSeconds,
        rating: averageRating(tracks),
    };
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

const artistIdField = databaseId.nullish().transform((artistId) => artistId ?? null);

// Songs of the album that are in the music folder on the PC (ADR 0042). Only a script sends
// them, together with an artist, because the album is saved as listened right away.
const fromPcVideoIdsField = z.array(z.string().max(20)).max(200).default([]);

// The album comes either from a pasted link or, as browseId, from an artist's discography.
const createAlbumSchema = z.union([
    z.object({
        // pipe() rejects the null that parseAlbumLink returns for links that are not albums or playlists.
        url: z.string().trim().max(MAX_URL_LENGTH).transform(parseAlbumLink).pipe(z.custom<AlbumLink>((link) => link !== null)),
        artistId: artistIdField,
        fromPcVideoIds: fromPcVideoIdsField,
    }).transform(({ url, ...rest }) => ({ link: url, ...rest })),
    z.object({
        browseId: z.string().max(100).regex(/^MPREb_[\w-]+$/),
        artistId: artistIdField,
        fromPcVideoIds: fromPcVideoIdsField,
    }).transform(({ browseId, ...rest }) => ({ link: { kind: 'album', browseId } as AlbumLink, ...rest })),
]);

// Only the fields that are sent are changed, but at least one has to be sent.
const albumUpdateSchema = z.object({
    status: z.enum(albumStatuses).optional(),
    type: z.enum(releaseTypes).optional(),
    releaseDate: dateOnly.nullable().optional(),
    artistId: databaseId.nullable().optional(),
}).refine((update) => Object.keys(update).length > 0);

// A skipped track has no rating, so a rating together with skipped is rejected.
const trackRatingSchema = z.object({
    rating: z.int().min(1).max(10).nullable(),
    skipped: z.boolean().default(false),
}).refine((input) => !(input.skipped && input.rating !== null));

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

async function findArtistNames(): Promise<ArtistName[]> {
    return db.select({ id: artistsTable.id, name: artistsTable.name }).from(artistsTable).orderBy(asc(artistsTable.id));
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
    const [albums, tracks, artists] = await Promise.all([
        db.select().from(albumsTable).orderBy(asc(albumsTable.id)),
        db.select().from(albumTracksTable),
        findArtistNames(),
    ]);
    return context.json({
        albums: albums.map((album) => toAlbumDto(album, tracks, artists)),
    });
});

app.get('/:id', idParams(['id'], 'Album not found.'), async (context) => {
    const { id } = context.req.valid('param');

    const album = await findAlbum(id);
    if (!album) {
        return context.json({ error: 'Album not found.' }, 404);
    }
    return context.json(toAlbumDto(album, await findAlbumTracks(id), await findArtistNames()));
});

app.post('/', youtubeRateLimit, jsonBody(createAlbumSchema, 'Please provide a YouTube Music album link.'), async (context) => {
    const input = context.req.valid('json');
    const isFromPc = input.fromPcVideoIds.length > 0;

    if (isFromPc && input.artistId === null) {
        return context.json({ error: 'An artist is required to import songs from the PC.' }, 400);
    }
    if (input.artistId !== null && !await artistExists(input.artistId)) {
        return context.json({ error: 'The selected artist does not exist.' }, 404);
    }

    let album: YouTubeMusicAlbum;
    try {
        album = await fetchAlbumByLink(input.link);
    } catch (error) {
        console.error('Could not load the album from YouTube Music:', error);
        const message = error instanceof Error ? error.message : 'YouTube Music request failed.';
        return context.json({ error: `Could not load the album from YouTube Music. ${message}` }, 502);
    }

    // A song that is not on the album means the wrong album: better no import than a lost mark.
    const albumVideoIds = album.tracks.map((track) => track.videoId);
    if (!input.fromPcVideoIds.every((videoId) => albumVideoIds.includes(videoId))) {
        return context.json({ error: 'Not all songs from the PC are on this album.' }, 400);
    }

    const releaseDate = await loadReleaseDate(album);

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
                // Heard long ago, so it skips the To-Listen queue. listenedAt stays empty: the day is unknown.
                status: isFromPc ? 'listened' : 'to-listen',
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
                    hasMusicVideo: track.hasMusicVideo,
                    fromPc: input.fromPcVideoIds.includes(track.videoId),
                })))
                .returning();
        }
        return { album: newAlbum, tracks: newTracks };
    });

    if (!savedAlbum) {
        // The id lets the app offer "Go to album" instead of a dead end.
        const [existing] = await db.select({ id: albumsTable.id })
            .from(albumsTable)
            .where(eq(albumsTable.youtubeBrowseId, album.browseId))
            .limit(1);
        return context.json({ error: 'This album has already been added.', albumId: existing.id }, 409);
    }
    return context.json(toAlbumDto(savedAlbum.album, savedAlbum.tracks, await findArtistNames()), 201);
});

app.patch('/:id', idParams(['id'], 'Album not found.'), jsonBody(albumUpdateSchema, 'Please provide valid album details.'), async (context) => {
    const { id } = context.req.valid('param');

    const input = context.req.valid('json');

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
    // Like videos: only the first time counts, and only when the status changes.
    if (nextStatus === 'listened' && album.status !== 'listened' && album.listenedAt === null) {
        changes.listenedAt = new Date();
    }

    const [updatedAlbum] = await db
        .update(albumsTable)
        .set(changes)
        .where(eq(albumsTable.id, id))
        .returning();
    if (!updatedAlbum) {
        return context.json({ error: 'Album not found.' }, 404);
    }

    return context.json(toAlbumDto(updatedAlbum, await findAlbumTracks(id), await findArtistNames()));
});

app.delete('/:id', idParams(['id'], 'Album not found.'), async (context) => {
    const { id } = context.req.valid('param');

    // Tracks are deleted by the database (onDelete: 'cascade').
    const [deletedAlbum] = await db
        .delete(albumsTable)
        .where(eq(albumsTable.id, id))
        .returning({ id: albumsTable.id });
    if (!deletedAlbum) {
        return context.json({ error: 'Album not found.' }, 404);
    }
    return context.body(null, 204);
});

app.patch('/:id/tracks/:trackId', idParams(['id', 'trackId'], 'Track not found.'), jsonBody(trackRatingSchema, 'Please provide a rating from 1 to 10, or null. A skipped track has no rating.'), async (context) => {
    const { id: albumId, trackId } = context.req.valid('param');

    const input = context.req.valid('json');

    const album = await findAlbum(albumId);
    if (!album) {
        return context.json({ error: 'Track not found.' }, 404);
    }

    const [updatedTrack] = await db
        .update(albumTracksTable)
        .set({ rating: input.rating, skipped: input.skipped })
        .where(and(eq(albumTracksTable.id, trackId), eq(albumTracksTable.albumId, albumId)))
        .returning();
    if (!updatedTrack) {
        return context.json({ error: 'Track not found.' }, 404);
    }
    const artists = await findArtistNames();
    const matchedArtistId = findMatchedArtistId(album, artists);
    return context.json(toTrackDto(updatedTrack, { artistName: album.artistName, matchedArtistId }, artists));
});

app.delete('/:id/tracks/:trackId', idParams(['id', 'trackId'], 'Track not found.'), async (context) => {
    const { id: albumId, trackId } = context.req.valid('param');

    const [deletedTrack] = await db
        .delete(albumTracksTable)
        .where(and(eq(albumTracksTable.id, trackId), eq(albumTracksTable.albumId, albumId)))
        .returning({ id: albumTracksTable.id });
    if (!deletedTrack) {
        return context.json({ error: 'Track not found.' }, 404);
    }
    return context.body(null, 204);
});

export default app;
