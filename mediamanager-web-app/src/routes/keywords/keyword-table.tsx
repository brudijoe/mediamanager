import { useState } from "react";
import { Tags } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { roundedTableBodyClassName } from "@/components/common/rounded-rows";
import { SortButton } from "@/components/common/sort-button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useKeywords } from "@/hooks/useKeywords";
import { KeywordRow } from "./keyword-row";
import {
    DEFAULT_KEYWORD_SORT,
    nextKeywordSort,
    sortKeywords,
    type KeywordSort,
    type KeywordSortColumn,
} from "./keyword-sort";

const columnLabels: Record<KeywordSortColumn, string> = {
    name: "Keyword",
    videos: "Videos",
    highlights: "Highlights",
};

function ariaSort(sort: KeywordSort, column: KeywordSortColumn) {
    if (sort.column !== column) {
        return "none";
    }
    if (sort.direction === "asc") {
        return "ascending";
    }
    return "descending";
}

// About as many as there are, so the page keeps its height once they are loaded.
const SKELETON_ROWS = 12;

/** The table while loading: a header and rows as high as the real ones. */
function KeywordTableSkeleton() {
    return (
        <Card role="status" aria-label="Loading keywords" className="gap-0 divide-y p-2">
            <div className="flex h-10 items-center px-2">
                <Skeleton className="h-5 w-40" />
            </div>
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <div key={index} className="flex h-[62px] items-center px-2 sm:h-[45px]">
                    <Skeleton className="h-5 w-20 rounded-full" />
                </div>
            ))}
        </Card>
    );
}

/** All keywords with an edit button each. Sorted by usage, or by a column the user clicks. */
export function KeywordTable() {
    const { data: keywords = [], isPending } = useKeywords();
    const [sort, setSort] = useState<KeywordSort>(DEFAULT_KEYWORD_SORT);

    if (isPending) {
        return <KeywordTableSkeleton />;
    }
    if (keywords.length === 0) {
        return <EmptyState icon={Tags} title="No keywords yet" />;
    }

    function sortButton(column: KeywordSortColumn, centered = false) {
        let direction = null;
        if (sort.column === column) {
            direction = sort.direction;
        }
        const next = nextKeywordSort(sort, column);
        return (
            <SortButton
                label={columnLabels[column]}
                direction={direction}
                nextDirection={next.direction}
                onClick={() => setSort(next)}
                centered={centered}
            />
        );
    }

    return (
        // In a card like the lists on the other pages, so the table does not float on the background.
        <Card className="p-2">
            {/* Fixed layout: the keyword column takes the free space and wraps long names,
                the others keep their width, so the edit button always fits on small screens. */}
            <Table aria-label="Keywords" className="table-fixed">
                {/* The widths, because the first header row has only one cell on small screens. */}
                <colgroup>
                    <col />
                    <col className="hidden w-72 md:table-column" />
                    <col className="hidden w-28 sm:table-column" />
                    <col className="hidden w-32 sm:table-column" />
                    {/* Room for edit and delete; delete only shows for unused keywords. */}
                    <col className="w-20" />
                </colgroup>
                <TableHeader>
                    {/* Small screens hide the count columns, so all sort buttons share one row as wide as the table. */}
                    <TableRow className="hover:bg-transparent sm:hidden">
                        <TableHead colSpan={2} aria-sort={ariaSort(sort, "name")}>
                            <div className="flex flex-wrap gap-x-2">
                                {sortButton("name")}
                                {sortButton("videos")}
                                {sortButton("highlights")}
                            </div>
                        </TableHead>
                    </TableRow>
                    <TableRow className="hidden hover:bg-transparent sm:table-row">
                        <TableHead aria-sort={ariaSort(sort, "name")}>{sortButton("name")}</TableHead>
                        <TableHead className="hidden md:table-cell">Used for</TableHead>
                        <TableHead aria-sort={ariaSort(sort, "videos")} className="text-center">
                            {sortButton("videos", true)}
                        </TableHead>
                        <TableHead aria-sort={ariaSort(sort, "highlights")} className="text-center">
                            {sortButton("highlights", true)}
                        </TableHead>
                        <TableHead>
                            <span className="sr-only">Actions</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className={roundedTableBodyClassName}>
                    {sortKeywords(keywords, sort).map((keyword) => (
                        <KeywordRow key={keyword.id} keyword={keyword} />
                    ))}
                </TableBody>
            </Table>
        </Card>
    );
}
