import { api, request, unwrap } from "@/api/client";
import type { components } from "@/api/generated/openapi";
import type {
    HighlightInput,
    VideoDetailsInput,
    VideoDto,
    VideoHighlightDto,
} from "@/types/types";

export async function fetchVideos(): Promise<VideoDto[]> {
    const result = await request(api.GET("/videos"), "Failed to load videos");
    return result.videos;
}

/** Without a status the link decides: one with a position is being watched already. */
export function createVideo(input: components["schemas"]["CreateVideoRequest"]): Promise<VideoDto> {
    return request(api.POST("/videos", { body: input }), "Failed to save video");
}

export async function updateVideoDetails(input: {
    id: number;
    details: VideoDetailsInput;
}): Promise<void> {
    await request(
        api.PATCH("/videos/{id}", { params: { path: { id: input.id } }, body: input.details }),
        "Failed to update video details",
    );
}

export async function deleteVideo(id: number): Promise<void> {
    await request(api.DELETE("/videos/{id}", { params: { path: { id } } }), "Failed to delete video");
}

export async function refreshVideoMetadata(id: number): Promise<void> {
    await request(api.POST("/videos/{id}/refresh", { params: { path: { id } } }), "Failed to refresh video metadata");
}

/** Saves that a seen video was watched again (ADR 0039): now, or at `watchedAt` to bring back a deleted rewatch. */
export async function addRewatch(input: { videoId: number; watchedAt: string | null }): Promise<void> {
    await request(
        api.POST("/videos/{id}/rewatches", {
            params: { path: { id: input.videoId } },
            body: { watchedAt: input.watchedAt },
        }),
        "Failed to save the rewatch",
    );
}

export async function deleteRewatch(input: { videoId: number; rewatchId: number }): Promise<void> {
    await request(
        api.DELETE("/videos/{id}/rewatches/{rewatchId}", {
            params: { path: { id: input.videoId, rewatchId: input.rewatchId } },
        }),
        "Failed to delete the rewatch",
    );
}

/** Ids of saved videos that could belong together with this one, the best match first (ADR 0051). */
export async function fetchRelatedSuggestions(videoId: number): Promise<number[]> {
    const result = await request(
        api.GET("/videos/{id}/related/suggestions", { params: { path: { id: videoId } } }),
        "Failed to load suggestions",
    );
    return result.videoIds;
}

/** Sets which videos belong together with this one (ADR 0051): they and the video become one group. */
export async function setRelatedVideos(input: { videoId: number; videoIds: number[] }): Promise<void> {
    await request(
        api.PUT("/videos/{id}/related", {
            params: { path: { id: input.videoId } },
            body: { videoIds: input.videoIds },
        }),
        "Failed to save the related videos",
    );
}

/** Adds the highlight, or saves it when it has an id already. */
export function saveVideoHighlight(input: {
    videoId: number;
    highlightId?: number;
    highlight: HighlightInput;
}): Promise<VideoHighlightDto> {
    const { videoId, highlightId, highlight } = input;
    if (highlightId === undefined) {
        return request(
            api.POST("/videos/{id}/highlights", { params: { path: { id: videoId } }, body: highlight }),
            "Failed to save video highlight",
        );
    }
    return request(
        api.PATCH("/videos/{id}/highlights/{highlightId}", { params: { path: { id: videoId, highlightId } }, body: highlight }),
        "Failed to save video highlight",
    );
}

export async function deleteVideoHighlight(input: {
    videoId: number;
    highlightId: number;
}): Promise<void> {
    const result = await api.DELETE("/videos/{id}/highlights/{highlightId}", {
        params: { path: { id: input.videoId, highlightId: input.highlightId } },
    });

    // Already deleted elsewhere (e.g. in the extension) before this page
    // reloaded: what the user wanted is done, the reload removes the card.
    if (result.response.status === 404) {
        return;
    }
    unwrap(result, "Failed to delete video highlight");
}
