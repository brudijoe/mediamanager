import type { KeywordDto } from "@/api/keywords";
import type { TagGroup } from "@/lib/tag-groups";
import type { HighlightWithVideo } from "@/routes/artists/components/highlights/highlight-with-video";
import type { VideoDto } from "@/types/types";

export type TagUsage = {
    /** With the tag on the video or on one of its highlights. */
    videos: VideoDto[];
    highlights: HighlightWithVideo[];
};

/** What uses a tag as this kind. The backend decides it (ADR 0047), here its ids become the loaded videos. */
export function tagUsage(tag: Pick<KeywordDto, "usage">, group: TagGroup, videos: VideoDto[]): TagUsage {
    const usage = tag.usage.find((item) => item.group === group);
    if (!usage) {
        return { videos: [], highlights: [] };
    }

    const videoIds = new Set(usage.videoIds);
    const highlightIds = new Set(usage.highlightIds);
    const usedVideos = videos.filter((video) => videoIds.has(video.id));
    const highlights = usedVideos.flatMap((video) => (
        (video.highlights ?? [])
            .filter((highlight) => highlightIds.has(highlight.id))
            .map((highlight) => ({ highlight, video }))
    ));
    return { videos: usedVideos, highlights };
}
