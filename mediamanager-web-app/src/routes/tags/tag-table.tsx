import { Sparkles, Star, Video, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/common/empty-state";
import { roundedTableBodyClassName } from "@/components/common/rounded-rows";
import { SortButton } from "@/components/common/sort-button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useKeywords } from "@/hooks/useKeywords";
import { useVideos } from "@/hooks/useVideos";
import { tagRating } from "@/lib/average-rating";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { tagGroupLooks } from "./tag-group-looks";
import { TagRow } from "./tag-row";
import { defaultTagSort, nextTagSort, sortTags, type TagSort, type TagSortColumn } from "./tag-sort";
import { tagUsage } from "./tag-usage";

function ariaSort(sort: TagSort, column: TagSortColumn) {
    if (sort.column !== column) {
        return "none";
    }
    if (sort.direction === "asc") {
        return "ascending";
    }
    return "descending";
}

// On phones the words do not fit above their columns. The star for a rating, like in an album's songs.
const phoneIcons: Partial<Record<TagSortColumn, LucideIcon>> = {
    rating: Star,
    videos: Video,
    highlights: Sparkles,
};

// About as many as there are, so the page keeps its height once they are loaded.
const SKELETON_ROWS = 12;

/** The table while loading: a header and rows as high as the real ones. */
function TagTableSkeleton({ label }: { label: string }) {
    return (
        <Card role="status" aria-label={label} className="gap-0 divide-y p-2">
            <div className="flex h-10 items-center px-2">
                <Skeleton className="h-5 w-40" />
            </div>
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <div key={index} className="flex h-[45px] items-center px-2">
                    <Skeleton className="h-5 w-20 rounded-full" />
                </div>
            ))}
        </Card>
    );
}

/** The tags of one kind with an edit button each. Sorted by usage, or by a column the user clicks. */
export function TagTable({ group }: { group: TagGroupInfo }) {
    const { data: allTags = [], isPending: tagsPending } = useKeywords();
    const { data: videos = [], isPending: videosPending } = useVideos();
    const [sort, setSort] = useState<TagSort>(defaultTagSort(group));

    if (tagsPending || videosPending) {
        return <TagTableSkeleton label={`Loading ${group.plural}`} />;
    }

    // A tag's own counts are for every use of the word; here only those as this kind count.
    const tags = allTags
        .filter((tag) => tag.groups.includes(group.value))
        .map((tag) => {
            const usage = tagUsage(tag, group.value, videos);
            return { ...tag, videoCount: usage.videos.length, highlightCount: usage.highlights.length, rating: tagRating(usage.videos.filter((video) => video.isSeen)) };
        });
    if (tags.length === 0) {
        return <EmptyState {...tagGroupLooks[group.value]} title={`No ${group.plural} yet`} />;
    }

    const columnLabels: Record<TagSortColumn, string> = {
        name: group.singularLabel,
        rating: "Rating",
        videos: "Videos",
        highlights: "Highlights",
    };

    function sortButton(column: TagSortColumn, centered = false) {
        let direction = null;
        if (sort.column === column) {
            direction = sort.direction;
        }
        const next = nextTagSort(sort, column);
        return (
            <SortButton
                label={columnLabels[column]}
                direction={direction}
                nextDirection={next.direction}
                onClick={() => setSort(next)}
                centered={centered}
                phoneIcon={phoneIcons[column]}
            />
        );
    }

    return (
        // In a card like the lists on the other pages, so the table does not float on the background.
        <Card className="p-2">
            {/* Fixed layout: the name takes the free space and wraps long names,
                the others keep their width, so the edit button always fits on small screens. */}
            <Table aria-label={group.label} className="table-fixed">
                <colgroup>
                    <col />
                    <col className="w-14 sm:w-32" />
                    {group.countColumns.map((column) => <col key={column} className="w-10 sm:w-32" />)}
                    {/* Room for edit and delete; delete only shows for unused tags. */}
                    <col className="w-16 sm:w-20" />
                </colgroup>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead aria-sort={ariaSort(sort, "name")}>{sortButton("name")}</TableHead>
                        <TableHead aria-sort={ariaSort(sort, "rating")} className="px-0 text-center sm:px-2">{sortButton("rating", true)}</TableHead>
                        {group.countColumns.map((column) => (
                            <TableHead key={column} aria-sort={ariaSort(sort, column)} className="px-0 text-center sm:px-2">
                                {sortButton(column, true)}
                            </TableHead>
                        ))}
                        <TableHead>
                            <span className="sr-only">Actions</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className={roundedTableBodyClassName}>
                    {sortTags(tags, sort).map((tag) => (
                        <TagRow key={tag.id} tag={tag} group={group} />
                    ))}
                </TableBody>
            </Table>
        </Card>
    );
}
