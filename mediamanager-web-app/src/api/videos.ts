import { AlreadyAddedError, ApiError } from "@/api/api-error";
import type { components } from "@/api/generated/openapi";
import type {
    HighlightInput,
    VideoDetailsInput,
    VideoDto,
    VideoListDto,
    VideoHighlightDto,
} from "@/types/types";

type VideoAlreadyAddedDto = components["schemas"]["VideoAlreadyAddedError"];

export async function fetchVideos(): Promise<VideoDto[]> {
    const response = await fetch("/api/videos");

    if (!response.ok) {
        throw new ApiError(`Failed to load videos (${response.status})`, response.status);
    }

    const result = await response.json() as VideoListDto;
    return result.videos;
}

export async function createVideo(input: { url: string }): Promise<VideoDto> {
    const response = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    if (!response.ok) {
        if (response.status === 409) {
            const result = await response.json() as VideoAlreadyAddedDto;
            throw new AlreadyAddedError(result.error, result.videoId);
        }
        // 429: the backend's shared limit for requests to YouTube is used up.
        if (response.status === 400 || response.status === 404 || response.status === 429 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to save video (${response.status})`, response.status);
    }

    return response.json() as Promise<VideoDto>;
}

export async function updateVideoDetails(input: {
    id: number;
    details: VideoDetailsInput;
}): Promise<void> {
    const { id, details } = input;
    const response = await fetch(`/api/videos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
    });

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to update video details (${response.status})`, response.status);
    }
}

export async function deleteVideo(id: number): Promise<void> {
    const response = await fetch(`/api/videos/${id}`, {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new ApiError(`Failed to delete video (${response.status})`, response.status);
    }
}

export async function refreshVideoMetadata(id: number): Promise<void> {
    const response = await fetch(`/api/videos/${id}/refresh`, {
        method: "POST",
    });

    if (!response.ok) {
        if (response.status === 404 || response.status === 429 || response.status === 502 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to refresh video metadata (${response.status})`, response.status);
    }
}

export async function saveVideoHighlight(input: {
    videoId: number;
    highlightId?: number;
    highlight: HighlightInput;
}): Promise<VideoHighlightDto> {
    const { videoId, highlightId, highlight } = input;
    const response = await fetch(
        highlightId === undefined
            ? `/api/videos/${videoId}/highlights`
            : `/api/videos/${videoId}/highlights/${highlightId}`,
        {
            method: highlightId === undefined ? "POST" : "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(highlight),
        },
    );

    if (!response.ok) {
        if (response.status === 400 || response.status === 404 || response.status === 503) {
            const result = await response.json() as { error: string };
            throw new ApiError(result.error, response.status);
        }

        throw new ApiError(`Failed to save video highlight (${response.status})`, response.status);
    }

    return response.json() as Promise<VideoHighlightDto>;
}

export async function deleteVideoHighlight(input: {
    videoId: number;
    highlightId: number;
}): Promise<void> {
    const response = await fetch(`/api/videos/${input.videoId}/highlights/${input.highlightId}`, {
        method: "DELETE",
    });

    // Already deleted elsewhere (e.g. in the extension) before this page
    // reloaded: what the user wanted is done, the reload removes the card.
    if (response.status === 404) {
        return;
    }

    if (!response.ok) {
        throw new ApiError(`Failed to delete video highlight (${response.status})`, response.status);
    }
}