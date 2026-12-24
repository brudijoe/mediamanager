import { useKeywords } from "@/hooks/useKeywords";
import { keywordNamesIn } from "@/lib/keyword-groups";
import type { VideoDto } from "@/types/types";

/** All keywords that say what an Entertainment video is about, e.g. "movies" (ADR 0036). */
export function useTopicNames() {
    const { data: keywords = [], isPending } = useKeywords();
    return { topicNames: keywordNamesIn(keywords, ["topics"]), isPending };
}

/** The topics of these videos, most frequent first. A channel has no topics of its own: they change with its videos. */
export function topicsOf(videos: Pick<VideoDto, "keywords">[], topicNames: string[]): string[] {
    function count(topic: string) {
        return videos.filter((video) => video.keywords.includes(topic)).length;
    }

    return topicNames
        .filter((topic) => count(topic) > 0)
        .sort((first, second) => count(second) - count(first) || first.localeCompare(second));
}
