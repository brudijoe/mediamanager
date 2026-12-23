import type { VideoDto, VideoHighlightDto } from "@/types/types";

/** A highlight with the video it belongs to, for lists of highlights across videos. */
export type HighlightWithVideo = {
    highlight: VideoHighlightDto;
    video: VideoDto;
};

/**
 * Every highlight of the videos that match, whatever their status: scenes are mostly marked
 * while a video is still being watched, and the member counts include them too.
 */
function highlightsOf(videos: VideoDto[], keepVideo: (video: VideoDto) => boolean, keepHighlight: (highlight: VideoHighlightDto) => boolean): HighlightWithVideo[] {
    const items: HighlightWithVideo[] = [];
    for (const video of videos) {
        if (!keepVideo(video)) {
            continue;
        }
        for (const highlight of video.highlights ?? []) {
            if (keepHighlight(highlight)) {
                items.push({ highlight, video });
            }
        }
    }
    return items;
}

/** The highlights of an artist's videos. */
export function artistHighlightsOf(videos: VideoDto[], artistId: number): HighlightWithVideo[] {
    return highlightsOf(videos, (video) => video.artistId === artistId, () => true);
}

/** The highlights with a keyword, of every artist. */
export function keywordHighlightsOf(videos: VideoDto[], keyword: string): HighlightWithVideo[] {
    return highlightsOf(videos, () => true, (highlight) => highlight.keywords.includes(keyword));
}

/** The highlights a member is in, also in videos of other artists (collaborations). */
export function memberHighlightsOf(videos: VideoDto[], memberId: number): HighlightWithVideo[] {
    return highlightsOf(videos, () => true, (highlight) => highlight.members.some((member) => member.id === memberId));
}
