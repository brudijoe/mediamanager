import { AlreadyAddedError, ApiError } from "@/api/api-error";
import type {
    AlbumDto,
    AlbumTrackDto,
    AlbumUpdateInput,
    CreateAlbumRequest,
    ReleaseDto,
} from "@/types/types";

// The backend answers errors with { error: "…" }; show that message if there is one.
async function readError(response: Response, fallback: string): Promise<ApiError> {
    try {
        const result = await response.json() as { error?: string; albumId?: number };
        if (response.status === 409 && result.error && result.albumId !== undefined) {
            return new AlreadyAddedError(result.error, result.albumId);
        }
        if (result.error) {
            return new ApiError(result.error, response.status);
        }
    } catch {
        // No JSON body, use the fallback below.
    }
    return new ApiError(`${fallback} (${response.status})`, response.status);
}

function jsonRequest(method: string, body: unknown): RequestInit {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

export async function fetchAlbums(): Promise<AlbumDto[]> {
    const response = await fetch("/api/albums");
    if (!response.ok) {
        throw await readError(response, "Failed to load albums");
    }
    const result = await response.json() as { albums: AlbumDto[] };
    return result.albums;
}

export async function createAlbum(input: CreateAlbumRequest): Promise<AlbumDto> {
    const response = await fetch("/api/albums", jsonRequest("POST", input));
    if (!response.ok) {
        throw await readError(response, "Failed to add album");
    }
    return response.json() as Promise<AlbumDto>;
}

export async function updateAlbum(input: { id: number; changes: AlbumUpdateInput }): Promise<AlbumDto> {
    const response = await fetch(`/api/albums/${input.id}`, jsonRequest("PATCH", input.changes));
    if (!response.ok) {
        throw await readError(response, "Failed to update album");
    }
    return response.json() as Promise<AlbumDto>;
}

export async function deleteAlbum(id: number): Promise<void> {
    const response = await fetch(`/api/albums/${id}`, { method: "DELETE" });
    if (!response.ok) {
        throw await readError(response, "Failed to delete album");
    }
}

export async function rateTrack(input: {
    albumId: number;
    trackId: number;
    rating: number | null;
    skipped: boolean;
}): Promise<AlbumTrackDto> {
    const response = await fetch(
        `/api/albums/${input.albumId}/tracks/${input.trackId}`,
        jsonRequest("PATCH", { rating: input.rating, skipped: input.skipped }),
    );
    if (!response.ok) {
        throw await readError(response, "Failed to rate track");
    }
    return response.json() as Promise<AlbumTrackDto>;
}

export async function deleteTrack(input: { albumId: number; trackId: number }): Promise<void> {
    const response = await fetch(`/api/albums/${input.albumId}/tracks/${input.trackId}`, {
        method: "DELETE",
    });
    if (!response.ok) {
        throw await readError(response, "Failed to delete track");
    }
}

/** The artist's releases on YouTube Music, each marked if it is already saved. */
export async function fetchDiscography(artistId: number): Promise<ReleaseDto[]> {
    const response = await fetch(`/api/artists/${artistId}/discography`);
    if (!response.ok) {
        throw await readError(response, "Failed to load releases");
    }
    const result = await response.json() as { releases: ReleaseDto[] };
    return result.releases;
}
