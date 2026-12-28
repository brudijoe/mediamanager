import { useState } from "react";
import type { NewVideoDto } from "@/api/new-videos";

/** What the user did with a video since the page was opened. */
export type Decision = "to-watch" | "watching" | "dismissed" | "series-hidden";

/**
 * Keeps the videos the user has decided about in the list until the page is left, although the backend
 * no longer sends them. Otherwise the next row would slide under the mouse, where a double click hits it.
 */
export function useDecisions<T extends NewVideoDto>(loadedVideos: T[]) {
    const [decided, setDecided] = useState<Array<{ video: T; decision: Decision }>>([]);

    function changeDecision(video: T, decision: Decision | null) {
        setDecided((current) => {
            const others = current.filter((item) => item.video.youtubeVideoId !== video.youtubeVideoId);
            return decision === null ? others : [...others, { video, decision }];
        });
    }

    const decisions = new Map(decided.map((item) => [item.video.youtubeVideoId, item.decision]));
    const openVideos = loadedVideos.filter((video) => !decisions.has(video.youtubeVideoId));
    // Newest first, as the backend sends them, so a decided video keeps its place.
    const videos = [...openVideos, ...decided.map((item) => item.video)]
        .sort((first, second) => second.publishedAt.localeCompare(first.publishedAt));

    return { videos, openVideos, decisions, changeDecision };
}
