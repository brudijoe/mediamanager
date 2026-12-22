import { api, request } from "@/api/client";
import type {
    AlbumDto,
    AlbumTrackDto,
    AlbumUpdateInput,
    CreateAlbumRequest,
    ReleaseDto,
} from "@/types/types";

export async function fetchAlbums(): Promise<AlbumDto[]> {
    const result = await request(api.GET("/albums"), "Failed to load albums");
    return result.albums;
}

export function createAlbum(input: CreateAlbumRequest): Promise<AlbumDto> {
    return request(api.POST("/albums", { body: input }), "Failed to add album");
}

export function updateAlbum(input: { id: number; changes: AlbumUpdateInput }): Promise<AlbumDto> {
    return request(
        api.PATCH("/albums/{id}", { params: { path: { id: input.id } }, body: input.changes }),
        "Failed to update album",
    );
}

export async function deleteAlbum(id: number): Promise<void> {
    await request(api.DELETE("/albums/{id}", { params: { path: { id } } }), "Failed to delete album");
}

export function rateTrack(input: {
    albumId: number;
    trackId: number;
    rating: number | null;
    skipped: boolean;
}): Promise<AlbumTrackDto> {
    return request(
        api.PATCH("/albums/{id}/tracks/{trackId}", {
            params: { path: { id: input.albumId, trackId: input.trackId } },
            body: { rating: input.rating, skipped: input.skipped },
        }),
        "Failed to rate track",
    );
}

export async function deleteTrack(input: { albumId: number; trackId: number }): Promise<void> {
    await request(
        api.DELETE("/albums/{id}/tracks/{trackId}", { params: { path: { id: input.albumId, trackId: input.trackId } } }),
        "Failed to delete track",
    );
}

/** The artist's releases on YouTube Music, each marked if it is already saved. */
export async function fetchDiscography(artistId: number): Promise<ReleaseDto[]> {
    const result = await request(
        api.GET("/artists/{artistId}/discography", { params: { path: { artistId } } }),
        "Failed to load releases",
    );
    return result.releases;
}
