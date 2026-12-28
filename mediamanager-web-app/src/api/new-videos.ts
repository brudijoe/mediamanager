import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";

export type NewVideoDto = components["schemas"]["NewVideo"];

/** The new videos of the subscribed channels (ADR 0053), newest first, already filtered by the rules of each channel. */
export async function fetchNewVideos(): Promise<NewVideoDto[]> {
    const result = await request(api.GET("/new-videos"), "Failed to load new videos");
    return result.videos;
}

export async function dismissNewVideo(youtubeVideoId: string): Promise<void> {
    await request(
        api.PUT("/new-videos/{youtubeVideoId}/dismissed", { params: { path: { youtubeVideoId } } }),
        "Failed to dismiss the video",
    );
}

/** Looks for English subtitles again. */
export async function refreshNewVideo(youtubeVideoId: string): Promise<void> {
    await request(
        api.POST("/new-videos/{youtubeVideoId}/refresh", { params: { path: { youtubeVideoId } } }),
        "Failed to refresh the video",
    );
}

/** Undoes `dismissNewVideo`. */
export async function restoreNewVideo(youtubeVideoId: string): Promise<void> {
    await request(
        api.DELETE("/new-videos/{youtubeVideoId}/dismissed", { params: { path: { youtubeVideoId } } }),
        "Failed to bring back the video",
    );
}
