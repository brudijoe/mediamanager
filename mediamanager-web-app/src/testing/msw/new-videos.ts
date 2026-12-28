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
        artists: [{ id: 1, name: "tripleS" }],
        subtitlesNeeded: true,
        englishSubtitles: null,
        subtitleCheckFailed: false,
        refreshRemainingMs: 0,
        ...overrides,
    };
}

/**
 * A fake backend for the Overview that remembers dismissed and refreshed videos and hidden series. Pass the videos backend,
 * too: like the real one it then leaves out the videos saved there.
 */
export function createNewVideoBackend(initialVideos: NewVideoDto[], videoBackend?: { readonly videos: VideoDto[] }) {
    let newVideos = [...initialVideos];
    const dismissedIds = new Set<string>();
    const hiddenSeries: string[] = [];

    function isOpen(video: NewVideoDto) {
        const isSaved = videoBackend?.videos.some((saved) => saved.url === video.url);
        const isHidden = hiddenSeries.some((name) => video.title.includes(name));
        return !isSaved && !isHidden && !dismissedIds.has(video.youtubeVideoId);
    }

    const handlers = [
        http.get("/new-videos", ({ response }) => response(200).json({ videos: newVideos.filter(isOpen) })),

        // The parts of the title, the last one first. How often they repeat only the real backend looks at.
        http.get("/new-videos/{youtubeVideoId}/series-suggestions", ({ params, response }) => {
            const video = newVideos.find((item) => item.youtubeVideoId === params.youtubeVideoId);
            const parts = video?.title.split(" | ") ?? [];
            const names = parts.length > 1 ? parts.reverse() : [];
            return response(200).json({ suggestions: names.map((name) => ({ name, videoCount: 1 })) });
        }),

        http.put("/new-videos/{youtubeVideoId}/hidden-series", async ({ request, response }) => {
            hiddenSeries.push((await request.json()).name);
            return response(204).empty();
        }),

        // Like a successful check on YouTube: English subtitles were found.
        http.post("/new-videos/{youtubeVideoId}/refresh", ({ params, response }) => {
            newVideos = newVideos.map((video) => (
                video.youtubeVideoId === params.youtubeVideoId ? { ...video, englishSubtitles: true } : video
            ));
            return response(204).empty();
        }),

        http.put("/new-videos/{youtubeVideoId}/dismissed", ({ params, response }) => {
            dismissedIds.add(params.youtubeVideoId);
            return response(204).empty();
        }),

        http.delete("/new-videos/{youtubeVideoId}/dismissed", ({ params, response }) => {
            dismissedIds.delete(params.youtubeVideoId);
            return response(204).empty();
        }),
    ];

    return { handlers, dismissedIds, hiddenSeries };
}
