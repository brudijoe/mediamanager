import type { VideoDto } from "@/types/types";

/** Keywords of all highlights of a video, without duplicates. */
export function getHighlightKeywords(video: Pick<VideoDto, "highlights">): string[] {
    const keywords = (video.highlights ?? []).flatMap((highlight) => highlight.keywords);
    return [...new Set(keywords)];
}

/**
 * All keywords of a video: the ones set on the video plus those of its highlights.
 * Highlight keywords are not saved on the video, so removing one from the last
 * highlight removes it here too, while keywords set on the video itself stay.
 */
export function getVideoKeywords(video: VideoDto): string[] {
    return [...new Set([...video.keywords, ...getHighlightKeywords(video)])];
}

/**
 * The keywords an edit form starts with: only those set on the video. One that a highlight has, too,
 * is left to the highlight. Not in Entertainment: there a topic and a moment may share a name.
 */
export function getEditableKeywords(video: Pick<VideoDto, "keywords" | "highlights" | "entertainmentChannelId">): string[] {
    if (video.entertainmentChannelId !== null) {
        return video.keywords;
    }
    const highlightKeywords = getHighlightKeywords(video);
    return video.keywords.filter((keyword) => !highlightKeywords.includes(keyword));
}
