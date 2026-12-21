import type { VideoDto, VideoHighlightDto } from "@/types/types";

/** A highlight with the video it belongs to, for lists of highlights across videos. */
export type HighlightWithVideo = {
    highlight: VideoHighlightDto;
    video: VideoDto;
};

/**
 * The highlights of an artist's watched videos, the same videos as on the artist's Videos page
 * (whose card counts them too). Videos still being watched keep theirs on the Videos page.
 */
export function watchedHighlightsOf(videos: VideoDto[], artistId: number): HighlightWithVideo[] {
    const items: HighlightWithVideo[] = [];
    for (const video of videos) {
        if (video.artistId !== artistId || video.status !== "watched") {
            continue;
        }
        for (const highlight of video.highlights ?? []) {
            items.push({ highlight, video });
        }
    }
    return items;
}
