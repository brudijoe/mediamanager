import type { LinkDto } from "@/types/types";
import type { HighlightWithVideo } from "../videos/highlights-by-year";

export type KeywordMatches = {
    videos: LinkDto[];
    highlights: HighlightWithVideo[];
};

/**
 * Finds the watched videos and highlights of one artist that have a keyword.
 * Only watched videos count, like on the artist's video page.
 * A video counts when the keyword is set on the video or on one of its highlights,
 * so no video with a matching highlight is missing from the list.
 */
export function findKeywordMatches(links: LinkDto[], artistId: number, keyword: string): KeywordMatches {
    const videos: LinkDto[] = [];
    const highlights: HighlightWithVideo[] = [];

    links.forEach((link) => {
        if (link.artistId !== artistId) {
            return;
        }
        if (link.status !== "watched") {
            return;
        }

        const matchingHighlights = (link.highlights ?? []).filter((highlight) =>
            hasKeyword(highlight.keywords, keyword),
        );
        matchingHighlights.forEach((highlight) => highlights.push({ highlight, video: link }));

        if (hasKeyword(link.keywords, keyword) || matchingHighlights.length > 0) {
            videos.push(link);
        }
    });

    return { videos, highlights };
}

// Case-insensitive, so "/keywords/Funny" still finds "funny".
function hasKeyword(keywords: string[], keyword: string) {
    const wanted = keyword.toLowerCase();
    return keywords.some((current) => current.toLowerCase() === wanted);
}
