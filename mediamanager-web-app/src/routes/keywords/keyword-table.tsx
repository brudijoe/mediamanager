import { useState } from "react";
import { Sparkles } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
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

/** All keywords with an edit button each. Sorted by usage, or by a column the user clicks. */
export function KeywordTable() {
    const { data: keywords = [], isPending } = useKeywords();
    const [sort, setSort] = useState<KeywordSort>(DEFAULT_KEYWORD_SORT);

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-40 w-full" />;
    }
    if (keywords.length === 0) {
        return <EmptyState icon={Sparkles} title="No keywords yet" />;
    }

    function sortButton(column: KeywordSortColumn) {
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
            />
        );
    }

    return (
        // In a card like the lists on the other pages, so the table does not float on the background.
        <Card className="p-2">
            {/* Fixed layout: the keyword column takes the free space and wraps long names,
                the others keep their width, so the edit button always fits on small screens. */}
            <Table aria-label="Keywords" className="table-fixed">
                <TableHeader>
                    <TableRow>
                        <TableHead aria-sort={ariaSort(sort, "name")} className="h-auto py-1 whitespace-normal">
                            <div className="flex flex-wrap gap-x-3">
                                {sortButton("name")}
                                {/* Small screens hide the count columns, so their sort buttons sit here. */}
                                <span className="contents sm:hidden">
                                    {sortButton("videos")}
                                    {sortButton("highlights")}
                                </span>
                            </div>
                        </TableHead>
                        <TableHead aria-sort={ariaSort(sort, "videos")} className="hidden w-28 sm:table-cell">
                            {sortButton("videos")}
                        </TableHead>
                        <TableHead aria-sort={ariaSort(sort, "highlights")} className="hidden w-32 sm:table-cell">
                            {sortButton("highlights")}
                        </TableHead>
                        {/* Room for edit and delete; delete only shows for unused keywords. */}
                        <TableHead className="w-20">
                            <span className="sr-only">Actions</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortKeywords(keywords, sort).map((keyword) => (
                        <KeywordRow key={keyword.id} keyword={keyword} />
                    ))}
                </TableBody>
            </Table>
        </Card>
    );
}
