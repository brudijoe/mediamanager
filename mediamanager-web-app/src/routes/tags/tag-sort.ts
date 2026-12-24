import type { KeywordDto } from "@/api/keywords";
import type { SortDirection } from "@/components/common/sort-button";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { sortKeywordsByUsage } from "@/lib/usage-order";

export type TagSortColumn = "name" | "videos" | "highlights";

export type TagSort = {
    column: TagSortColumn;
    direction: SortDirection;
};

/** Most used first, the same order as every other list of tags. */
export function defaultTagSort(group: TagGroupInfo): TagSort {
    return { column: group.countColumns[0], direction: "desc" };
}

function compareBy(column: TagSortColumn, first: KeywordDto, second: KeywordDto) {
    if (column === "name") {
        return first.name.localeCompare(second.name);
    }
    if (column === "videos") {
        return first.videoCount - second.videoCount;
    }
    return first.highlightCount - second.highlightCount;
}

/**
 * Sorts by the chosen column. Tags with the same value stay in usage order,
 * because the list is sorted by usage first and sort() keeps equal items in place.
 */
export function sortTags(tags: KeywordDto[], sort: TagSort): KeywordDto[] {
    return sortKeywordsByUsage(tags).sort((first, second) => {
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
export function nextTagSort(current: TagSort, column: TagSortColumn): TagSort {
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
