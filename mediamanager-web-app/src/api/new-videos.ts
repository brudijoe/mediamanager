import { api, request } from "@/api/client";
import type { components } from "@/api/generated/openapi";
import type { SeriesSuggestionDto } from "@/api/subscriptions";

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

/** The parts of the video's title that can name its series, the most likely first. */
export async function fetchSeriesSuggestionsOfVideo(youtubeVideoId: string): Promise<SeriesSuggestionDto[]> {
    const result = await request(
        api.GET("/new-videos/{youtubeVideoId}/series-suggestions", { params: { path: { youtubeVideoId } } }),
        "Failed to load suggestions",
    );
    return result.suggestions;
}

type HideSeriesInput = { youtubeVideoId: string; name: string };

/** Hides all videos of the channel with this text in the title. */
export async function hideSeriesOfVideo({ youtubeVideoId, name }: HideSeriesInput): Promise<void> {
    await request(
        api.PUT("/new-videos/{youtubeVideoId}/hidden-series", { params: { path: { youtubeVideoId } }, body: { name } }),
        "Failed to hide the series",
    );
}
