import type { VideoDto } from "@/types/types";
import type { HighlightWithVideo } from "../highlights/highlight-with-video";

export type KeywordMatches = {
    videos: VideoDto[];
    highlights: HighlightWithVideo[];
};

/**
 * Finds the watched videos and highlights of one artist that have a keyword.
 * Only watched videos count, like on the artist's video page.
 * A video counts when the keyword is set on the video or on one of its highlights,
 * so no video with a matching highlight is missing from the list.
 */
export function findKeywordMatches(allVideos: VideoDto[], artistId: number, keyword: string): KeywordMatches {
    const videos: VideoDto[] = [];
    const highlights: HighlightWithVideo[] = [];

    allVideos.forEach((video) => {
        if (video.artistId !== artistId) {
            return;
        }
        if (video.status !== "watched") {
            return;
        }

        const matchingHighlights = (video.highlights ?? []).filter((highlight) =>
            hasKeyword(highlight.keywords, keyword),
        );
        matchingHighlights.forEach((highlight) => highlights.push({ highlight, video }));

        if (hasKeyword(video.keywords, keyword) || matchingHighlights.length > 0) {
            videos.push(video);
        }
    });

    return { videos, highlights };
}

// Case-insensitive, so "/keywords/Funny" still finds "funny".
function hasKeyword(keywords: string[], keyword: string) {
    const wanted = keyword.toLowerCase();
    return keywords.some((current) => current.toLowerCase() === wanted);
}
