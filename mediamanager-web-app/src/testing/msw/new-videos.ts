import type { NewVideoDto } from "@/api/new-videos";
import type { VideoDto } from "@/types/types";
import { http } from "./http";

/** A new video of a subscribed channel as the backend returns it. */
export function makeNewVideo(overrides: Partial<NewVideoDto> = {}): NewVideoDto {
    const youtubeVideoId = overrides.youtubeVideoId ?? "W8p6aeXaXZM";
    return {
        youtubeVideoId,
        url: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
        title: "In Taipei Behind",
        thumbnailUrl: `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`,
        publishedAt: "2026-12-27T10:00:16.000Z",
        durationSeconds: 1081,
        youtubeChannelId: "UCtriples",
        channelName: "tripleS official",
        channelImageFile: null,
        ...overrides,
    };
}

/**
 * A fake backend for the Overview that remembers dismissed videos. Pass the videos backend, too:
 * like the real one it then leaves out the videos saved there.
 */
export function createNewVideoBackend(newVideos: NewVideoDto[], videoBackend?: { readonly videos: VideoDto[] }) {
    const dismissedIds = new Set<string>();

    function isOpen(video: NewVideoDto) {
        const isSaved = videoBackend?.videos.some((saved) => saved.url === video.url);
        return !isSaved && !dismissedIds.has(video.youtubeVideoId);
    }

    const handlers = [
        http.get("/new-videos", ({ response }) => response(200).json({ videos: newVideos.filter(isOpen) })),

        http.put("/new-videos/{youtubeVideoId}/dismissed", ({ params, response }) => {
            dismissedIds.add(params.youtubeVideoId);
            return response(204).empty();
        }),

        http.delete("/new-videos/{youtubeVideoId}/dismissed", ({ params, response }) => {
            dismissedIds.delete(params.youtubeVideoId);
            return response(204).empty();
        }),
    ];

    return { handlers, dismissedIds };
}
