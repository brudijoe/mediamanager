import type { KeywordDto } from "@/api/keywords";
import type { SortDirection } from "@/components/common/sort-button";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { sortKeywordsByUsage } from "@/lib/usage-order";

/** A tag with the counts of one kind and the average rating of its seen videos (null with too few). */
export type RatedTag = KeywordDto & { rating: number | null };

export type TagSortColumn = "name" | "rating" | "videos" | "highlights";

export type TagSort = {
    column: TagSortColumn;
    direction: SortDirection;
};

/** Most used first, the same order as every other list of tags. */
export function defaultTagSort(group: TagGroupInfo): TagSort {
    return { column: group.countColumns[0], direction: "desc" };
}

function compareBy(column: TagSortColumn, first: RatedTag, second: RatedTag) {
    if (column === "name") {
        return first.name.localeCompare(second.name);
    }
    if (column === "rating") {
        return (first.rating ?? 0) - (second.rating ?? 0);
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
export function sortTags(tags: RatedTag[], sort: TagSort): RatedTag[] {
    return sortKeywordsByUsage(tags).sort((first, second) => {
        // Tags without a rating stay last in both directions: there is nothing to compare.
        if (sort.column === "rating" && (first.rating === null) !== (second.rating === null)) {
            return first.rating === null ? 1 : -1;
        }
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
