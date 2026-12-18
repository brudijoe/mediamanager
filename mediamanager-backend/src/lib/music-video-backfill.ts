import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { albumsTable, albumTracksTable } from '../db/schema.js';
import { fetchAlbum } from './youtube-music.js';

// One album after the other with a pause: YouTube Music answers fast requests in a row
// with errors, and nobody waits for this.
const PAUSE_BETWEEN_ALBUMS_MS = 2_000;

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Albums saved before the music video marker existed have tracks without it (null).
 * Loads each such album once from YouTube Music and fills in the marker; ratings, status and
 * deleted tracks stay as they are. An album that fails keeps null and is tried again at the
 * next start. Tracks YouTube Music no longer lists get false, so they are not asked for again.
 */
export async function backfillMusicVideos(pauseMs = PAUSE_BETWEEN_ALBUMS_MS): Promise<void> {
    const albums = await db
        .selectDistinct({ id: albumsTable.id, browseId: albumsTable.youtubeBrowseId })
        .from(albumsTable)
        .innerJoin(albumTracksTable, eq(albumTracksTable.albumId, albumsTable.id))
        .where(isNull(albumTracksTable.hasMusicVideo));

    for (const [index, album] of albums.entries()) {
        if (index > 0) {
            await wait(pauseMs);
        }

        let musicVideoIds: string[];
        try {
            const loaded = await fetchAlbum(album.browseId);
            musicVideoIds = loaded.tracks.filter((track) => track.hasMusicVideo).map((track) => track.videoId);
        } catch (error) {
            console.error(`Could not load album ${album.id} to mark its music videos:`, error);
            continue;
        }

        const unknownTracksOfAlbum = and(eq(albumTracksTable.albumId, album.id), isNull(albumTracksTable.hasMusicVideo));
        if (musicVideoIds.length > 0) {
            await db
                .update(albumTracksTable)
                .set({ hasMusicVideo: true })
                .where(and(unknownTracksOfAlbum, inArray(albumTracksTable.videoId, musicVideoIds)));
        }
        await db
            .update(albumTracksTable)
            .set({ hasMusicVideo: false })
            .where(unknownTracksOfAlbum);
    }
}
