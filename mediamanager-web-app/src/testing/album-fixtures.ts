import type { AlbumDto, AlbumTrackDto } from "@/types/types";

// Shared test data: tripleS – <LOVE&POP> pt.1, as the backend returns it.
export function makeTrack(overrides: Partial<AlbumTrackDto> = {}): AlbumTrackDto {
    return {
        id: 1,
        albumId: 1,
        position: 1,
        title: "Sad Girls Schemin'",
        videoId: "gFyymeY7-7A",
        durationSeconds: 162,
        hasMusicVideo: false,
        rating: null,
        skipped: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

export function makeAlbum(overrides: Partial<AlbumDto> = {}): AlbumDto {
    return {
        id: 1,
        artistId: null,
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
