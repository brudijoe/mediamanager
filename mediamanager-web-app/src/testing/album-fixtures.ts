import type { AlbumDto, AlbumTrackDto } from "@/types/types";

/** The backend's rule (ADR 0042): from the PC, and neither rated nor skipped. */
export function isStillImported(track: Pick<AlbumTrackDto, "fromPc" | "rating" | "skipped">): boolean {
    return track.fromPc && track.rating === null && !track.skipped;
}

// Shared test data: tripleS – <LOVE&POP> pt.1, as the backend returns it.
export function makeTrack(overrides: Partial<Omit<AlbumTrackDto, "isImported">> = {}): AlbumTrackDto {
    const track = {
        id: 1,
        albumId: 1,
        position: 1,
        title: "Sad Girls Schemin'",
        videoId: "gFyymeY7-7A",
        durationSeconds: 162,
        hasMusicVideo: false,
        rating: null,
        skipped: false,
        fromPc: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
    return { ...track, isImported: isStillImported(track) };
}

/**
 * The backend finds the artist by the id, else by the name (ADR 0044). The fixtures only know
 * tripleS, artist 4 of `makeArtist()`: a test with another name sets `matchedArtistId` itself.
 */
function matchedArtistIdFor(overrides: Partial<AlbumDto>): number | null {
    if (overrides.artistId) {
        return overrides.artistId;
    }
    if (overrides.artistName) {
        return null;
    }
    return 4;
}

export function makeAlbum(overrides: Partial<AlbumDto> = {}): AlbumDto {
    const { matchedArtistId = matchedArtistIdFor(overrides) } = overrides;
    return {
        id: 1,
        artistId: null,
        matchedArtistId,
        matchedArtistName: matchedArtistId === null ? null : "tripleS",
        artistName: "tripleS",
        youtubeArtistChannelId: "UCn33sVkKks4vU4CbOXXmjQA",
        title: "<LOVE&POP> pt.1",
        type: "album",
        releaseDate: "2026-06-01",
        releaseYear: 2026,
        coverUrl: null,
        youtubeBrowseId: "MPREb_WeIqZ7U4ro3",
        youtubePlaylistId: "OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo",
        status: "listening",
        listenedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        tracks: [
            makeTrack(),
            makeTrack({ id: 2, position: 2, title: "Peer", videoId: "Ft4gm88JS1w", durationSeconds: 61 }),
        ],
        trackCount: 7,
        totalDurationSeconds: 1026,
        rating: null,
        ...overrides,
    };
}
