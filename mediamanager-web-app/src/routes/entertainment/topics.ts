import { useKeywords } from "@/hooks/useKeywords";
import { countTags, type CountedTag } from "@/lib/count-tags";
import { tagNamesIn } from "@/lib/tag-groups";
import type { VideoDto } from "@/types/types";

/** All keywords that say what an Entertainment video is about, e.g. "movies" (ADR 0036). */
export function useTopicNames() {
    const { data: keywords = [], isPending } = useKeywords();
    return { topicNames: tagNamesIn(keywords, "topics"), isPending };
}

/** The topics of these videos with their number of videos, most frequent first. A channel has no topics of its own: they change with its videos. */
export function topicsOf(videos: Pick<VideoDto, "keywords">[], topicNames: string[]): CountedTag[] {
    return countTags(videos.map((video) => video.keywords.filter((keyword) => topicNames.includes(keyword))));
}
