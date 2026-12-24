import type { KeywordDto } from "@/api/keywords";
import { belongingOf, offeredGroups, type TagGroup } from "@/lib/tag-groups";
import type { HighlightWithVideo } from "@/routes/artists/components/highlights/highlight-with-video";
import type { VideoDto } from "@/types/types";

export type TagUsage = {
    /** With the tag on the video or on one of its highlights. */
    videos: VideoDto[];
    highlights: HighlightWithVideo[];
};

/**
 * What uses a tag as this kind: "funny" can be a keyword and a moment, and each page counts
 * only its own. An item that is offered none of the tag's kinds (its video moved to
 * Entertainment later) counts everywhere, so it is never overlooked before deleting.
 */
export function tagUsage(tag: Pick<KeywordDto, "name" | "groups">, group: TagGroup, videos: VideoDto[]): TagUsage {
    function countsHere(item: "video" | "highlight", video: VideoDto) {
        const groups = offeredGroups(item, belongingOf(video));
        return groups.includes(group) || !groups.some((offered) => tag.groups.includes(offered));
    }

    const usage: TagUsage = { videos: [], highlights: [] };
    for (const video of videos) {
        const onVideo = video.keywords.includes(tag.name) && countsHere("video", video);
        let highlights: HighlightWithVideo[] = [];
        if (countsHere("highlight", video)) {
            highlights = (video.highlights ?? [])
                .filter((highlight) => highlight.keywords.includes(tag.name))
                .map((highlight) => ({ highlight, video }));
        }
        if (onVideo || highlights.length > 0) {
            usage.videos.push(video);
        }
        usage.highlights.push(...highlights);
    }
    return usage;
}
