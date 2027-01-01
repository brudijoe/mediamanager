import type { KeywordDto } from "@/api/keywords";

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

/**
 * Members who appear in the most videos first, so they are quick to tick.
 * Members with the same count keep their order (sort is stable).
 */
export function sortMembersByVideoCount<Member extends { videoCount: number }>(members: Member[]): Member[] {
    return [...members].sort((first, second) => second.videoCount - first.videoCount);
}
