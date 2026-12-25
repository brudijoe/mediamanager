import type { KeywordDto } from "@/api/keywords";
import type { VideoDto } from "@/types/types";

/**
 * Most used keywords first, so the usual ones are at the top of every keyword list.
 * Ties: more highlights first, then alphabetical.
 */
export function sortKeywordsByUsage<Keyword extends KeywordDto>(keywords: Keyword[]): Keyword[] {
    return [...keywords].sort((first, second) => {
        if (first.videoCount !== second.videoCount) {
            return second.videoCount - first.videoCount;
        }
        if (first.highlightCount !== second.highlightCount) {
            return second.highlightCount - first.highlightCount;
        }
        return first.name.localeCompare(second.name);
    });
}

/** How many videos each member is tagged in, by member id. */
export function countVideosPerMember(videos: VideoDto[]): Map<number, number> {
    const counts = new Map<number, number>();
    videos.forEach((video) => {
        video.members.forEach((member) => {
            counts.set(member.id, (counts.get(member.id) ?? 0) + 1);
        });
    });
    return counts;
}

/**
 * Members who appear in the most videos first, so they are quick to tick.
 * Members with the same count keep their order (sort is stable).
 */
export function sortMembersByVideoCount<T extends { id: number }>(
    members: T[],
    videoCountByMemberId: Map<number, number>,
): T[] {
    return [...members].sort((first, second) =>
        (videoCountByMemberId.get(second.id) ?? 0) - (videoCountByMemberId.get(first.id) ?? 0),
    );
}
