import type { KeywordDto } from "@/api/keywords";
import type { SortDirection } from "@/components/common/sort-button";
import { sortKeywordsByUsage } from "@/lib/usage-order";

export type KeywordSortColumn = "name" | "videos" | "highlights";

export type KeywordSort = {
    column: KeywordSortColumn;
    direction: SortDirection;
};

// Most used first, the same order as every other keyword list.
export const DEFAULT_KEYWORD_SORT: KeywordSort = { column: "videos", direction: "desc" };

function compareBy(column: KeywordSortColumn, first: KeywordDto, second: KeywordDto) {
    if (column === "name") {
        return first.name.localeCompare(second.name);
    }
    if (column === "videos") {
        return first.videoCount - second.videoCount;
    }
    return first.highlightCount - second.highlightCount;
}

/**
 * Sorts by the chosen column. Keywords with the same value stay in usage order,
 * because the list is sorted by usage first and sort() keeps equal items in place.
 */
export function sortKeywords(keywords: KeywordDto[], sort: KeywordSort): KeywordDto[] {
    return sortKeywordsByUsage(keywords).sort((first, second) => {
        const result = compareBy(sort.column, first, second);
        if (sort.direction === "desc") {
            return -result;
        }
        return result;
    });
}

/**
 * The sort after a click on a column header: the same column flips its direction;
 * a new column starts with the most useful direction (counts high to low, names A to Z).
 */
export function nextKeywordSort(current: KeywordSort, column: KeywordSortColumn): KeywordSort {
    if (current.column === column) {
        let direction: SortDirection = "asc";
        if (current.direction === "asc") {
            direction = "desc";
        }
        return { column, direction };
    }
    if (column === "name") {
        return { column, direction: "asc" };
    }
    return { column, direction: "desc" };
}
