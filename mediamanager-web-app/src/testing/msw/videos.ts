import { testVideo, withSeenValues } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { http } from "./http";

/**
 * A fake videos backend that remembers changes, like the real one: after
 * adding, deleting, or saving a video, the next `GET /videos` returns the new
 * list. Tests add `backend.handlers` to the worker and can check
 * `backend.videos` to see what was saved.
 */
export function createVideoBackend(initialVideos: VideoDto[]) {
    let videos = [...initialVideos];

    function findVideo(id: string) {
        return videos.find((video) => video.id === Number(id));
    }

    function replaceVideo(updated: VideoDto) {
        videos = videos.map((video) => (video.id === updated.id ? updated : video));
    }

    const handlers = [
        http.get("/videos", ({ response }) => response(200).json({ videos: videos.map(withSeenValues) })),

        http.post("/videos", async ({ request, response }) => {
            const { url, status } = await request.json();
            const video: VideoDto = {
                ...testVideo,
                id: Math.max(0, ...videos.map((item) => item.id)) + 1,
                url,
                status: status ?? "to-watch",
            };
            videos = [...videos, video];
            return response(201).json(video);
        }),

        http.patch("/videos/{id}", async ({ params, request, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found" });
            }

            const details = await request.json();
            replaceVideo({
                ...video,
                description: details.description,
                publishedAt: details.publishedAt,
                rating: details.rating,
                status: details.status,
                artistId: details.artistId,
                isCollaboration: details.isCollaboration,
                keywords: details.keywords,
                // The fake only knows the members the video already has.
                members: video.members.filter((member) => details.memberIds.includes(member.id)),
                positionSeconds: details.positionSeconds ?? video.positionSeconds,
            });
            return response(200).json(details);
        }),

        http.post("/videos/{id}/rewatches", async ({ params, request, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found." });
            }

            const { watchedAt } = await request.json();
            const rewatch = {
                id: Math.max(0, ...video.rewatches.map((item) => item.id)) + 1,
                watchedAt: watchedAt ?? new Date().toISOString(),
            };
            // Like the backend: oldest first, also after a deleted one came back.
            const rewatches = [...video.rewatches, rewatch].sort((first, second) => first.watchedAt.localeCompare(second.watchedAt));
            replaceVideo({ ...video, rewatches });
            return response(201).json(rewatch);
        }),

        http.delete("/videos/{id}/rewatches/{rewatchId}", ({ params, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Rewatch not found." });
            }

            const rewatches = video.rewatches.filter((rewatch) => rewatch.id !== Number(params.rewatchId));
            replaceVideo({ ...video, rewatches });
            return response(204).empty();
        }),

        // Like the backend: afterwards the video and the given ones are one group, with the groups they bring along.
        http.put("/videos/{id}/related", async ({ params, request, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found." });
            }

            const { videoIds } = await request.json();
            const added = videos.filter((item) => videoIds.includes(item.id) && !video.groupVideoIds.includes(item.id));
            const group = new Set([video.id, ...videoIds, ...added.flatMap((item) => item.groupVideoIds)]);
            const groupVideoIds = group.size > 1 ? [...group].sort((first, second) => first - second) : [];
            videos = videos.map((item) => {
                if (group.has(item.id)) {
                    return { ...item, groupVideoIds };
                }
                if (video.groupVideoIds.includes(item.id)) {
                    return { ...item, groupVideoIds: [] };
                }
                return item;
            });
            return response(204).empty();
        }),

        // The fake suggests every video of the same channel; how alike the titles are is up to the backend.
        http.get("/videos/{id}/related/suggestions", ({ params, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found." });
            }

            const suggestions = videos.filter((item) => item.id !== video.id
                && item.channelId === video.channelId
                && !video.groupVideoIds.includes(item.id));
            return response(200).json({ videoIds: suggestions.map((item) => item.id) });
        }),

        http.delete("/videos/{id}", ({ params, response }) => {
            videos = videos.filter((video) => video.id !== Number(params.id));
            return response(204).empty();
        }),

        http.patch("/videos/{id}/highlights/{highlightId}", async ({ params, request, response }) => {
            const video = findVideo(params.id);
            const highlight = video?.highlights?.find((item) => item.id === Number(params.highlightId));
            if (!video || !highlight) {
                return response(404).json({ error: "Highlight not found." });
            }

            const input = await request.json();
            const saved = {
                ...highlight,
                description: input.description,
                positionSeconds: input.positionSeconds,
                endSeconds: input.endSeconds,
                rating: input.rating,
                keywords: input.keywords,
                // The fake only knows the members the video already has.
                members: video.members.filter((member) => input.memberIds.includes(member.id)),
            };
            const highlights = (video.highlights ?? []).map((item) => (item.id === saved.id ? saved : item));
            replaceVideo({ ...video, highlights });
            return response(200).json(saved);
        }),

        http.delete("/videos/{id}/highlights/{highlightId}", ({ params, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found" });
            }

            const highlights = (video.highlights ?? []).filter((highlight) => highlight.id !== Number(params.highlightId));
            replaceVideo({ ...video, highlights });
            return response(204).empty();
        }),

        // Like a successful check on YouTube: English subtitles were found.
        http.post("/videos/{id}/refresh", ({ params, response }) => {
            const video = findVideo(params.id);
            if (!video) {
                return response(404).json({ error: "Video not found" });
            }

            const refreshed = {
                ...video,
                englishSubtitles: true,
                subtitleCheckedAt: new Date().toISOString(),
                subtitleCheckFailed: false,
            };
            replaceVideo(refreshed);
            return response(200).json(refreshed);
        }),
    ];

    return {
        handlers,
        /** The videos as the fake backend has them now. */
        get videos() {
            return videos;
        },
    };
}
