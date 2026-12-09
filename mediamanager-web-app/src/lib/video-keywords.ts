import type { LinkDto } from "@/types/types";

/** Keywords of all highlights of a video, without duplicates. */
export function getHighlightKeywords(link: LinkDto): string[] {
    const keywords = (link.highlights ?? []).flatMap((highlight) => highlight.keywords);
    return [...new Set(keywords)];
}

/**
 * All keywords of a video: the ones set on the video plus those of its highlights.
 * Highlight keywords are not saved on the video, so removing one from the last
 * highlight removes it here too, while keywords set on the video itself stay.
 */
export function getVideoKeywords(link: LinkDto): string[] {
    return [...new Set([...link.keywords, ...getHighlightKeywords(link)])];
}
