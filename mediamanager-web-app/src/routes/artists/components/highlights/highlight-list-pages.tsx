import { useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { CircleAlert, SearchX, Sparkles } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublishedYear, groupByPublishedYear } from "@/lib/published-year";
import { matchesRatingFilter } from "@/lib/rating";
import { RatingFilters } from "../rating-filter";
import { useRatingParam } from "../rating-filter-params";
import { useSearchParam } from "../search-param";
import { HighlightRowList } from "./highlight-row-list";
import { matchesHighlightSearch } from "./highlight-search";
import type { HighlightWithVideo } from "./highlight-with-video";

function highlightCountLabel(count: number): string {
    if (count === 1) {
        return "1 highlight";
    }
    return `${count} highlights`;
}

/** Highlights are grouped by the year their video was published, like the videos. */
function publishedAtOf(item: HighlightWithVideo): string | null {
    return item.video.publishedAt;
}

function HighlightListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading highlights">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/** Search and "Filters" of every highlight list, in one toolbar row. */
function HighlightToolbar({ search, onSearchChange }: { search: string; onSearchChange: (search: string) => void }) {
    return (
        <Toolbar filters={<RatingFilters paramName="highlightRating" />}>
            <ToolbarSearch label="Search highlights" value={search} onChange={onSearchChange} />
        </Toolbar>
    );
}

/** The highlights that match the search and the rating chosen in "Filters" (kept in the URL). */
function useMatchingHighlights(items: HighlightWithVideo[], search: string): HighlightWithVideo[] {
    const { rating } = useRatingParam("highlightRating");
    return items.filter((item) => matchesHighlightSearch(item, search) && matchesRatingFilter(item.highlight.rating, rating));
}

type HighlightsOverviewProps = {
    /** The artist of the page. */
    artistName: string;
    /** Every highlight of the page, before the search and the filter. */
    items: HighlightWithVideo[];
    isPending: boolean;
    /** The page's breadcrumb, e.g. `ArtistSectionHeader`. */
    header: ReactNode;
    /** Shown when there are no highlights at all, e.g. "No highlights featuring ChaeWon yet". */
    emptyTitle: string;
    /** Names the list in "All highlights" for screen readers, e.g. "All tripleS highlights". */
    listLabel: string;
    /** The page of one year, e.g. "/artists/triples/highlights/2026". */
    yearPath: (year: string) => string;
};

/**
 * All highlights in one box, then one link per year, like an artist's videos. Used for an
 * artist and for a member, so both look and search the same.
 */
export function HighlightsOverview({ artistName, items, isPending, header, emptyTitle, listLabel, yearPath }: HighlightsOverviewProps) {
    const location = useLocation();
    const { search, setSearch } = useSearchParam();
    // Open right away when the page starts with a search, e.g. from a keyword badge.
    const [allOpen, setAllOpen] = useState(search.trim() !== "");
    const matching = useMatchingHighlights(items, search);

    // A search wants to see its results, not a closed box: it opens "All highlights", and
    // clearing it closes the box again, back to the overview by year.
    function changeSearch(nextSearch: string) {
        setSearch(nextSearch);
        setAllOpen(nextSearch.trim() !== "");
    }

    let content;
    if (isPending) {
        content = <HighlightListSkeleton />;
    } else if (items.length === 0) {
        content = <EmptyState icon={Sparkles} color="highlights" title={emptyTitle} />;
    } else if (matching.length === 0) {
        content = <EmptyState icon={SearchX} title="No highlights match your search and filters" />;
    } else {
        const groups = groupByPublishedYear(matching, publishedAtOf);
        content = (
            <div className="space-y-3">
                <CollapsibleBox
                    title="All highlights"
                    meta={highlightCountLabel(matching.length)}
                    label={`All highlights (${matching.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <HighlightRowList artistName={artistName} items={matching} label={listLabel} />
                </CollapsibleBox>
                {groups.map(({ year, items: yearItems }) => (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={highlightCountLabel(yearItems.length)}
                        label={`${year} highlights (${yearItems.length})`}
                        // The URL keeps the search and the rating filter, so the year opens filtered the same way.
                        to={yearPath(year) + location.search}
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {header}
            <HighlightToolbar search={search} onSearchChange={changeSearch} />
            {content}
        </div>
    );
}

type HighlightsOfYearProps = {
    artistName: string;
    items: HighlightWithVideo[];
    isPending: boolean;
    /** The year as the breadcrumb shows it: "2026" or "Unknown year". */
    year: string;
    header: ReactNode;
    /** Names the list for screen readers, e.g. "tripleS highlights from 2026". */
    listLabel: string;
};

/** The highlights of the videos published in one year, with the same search and filter. */
export function HighlightsOfYear({ artistName, items, isPending, year, header, listLabel }: HighlightsOfYearProps) {
    const { search, setSearch } = useSearchParam();
    const matching = useMatchingHighlights(items, search);

    const isInYear = (item: HighlightWithVideo) => getPublishedYear(publishedAtOf(item)) === year;
    const inYear = matching.filter(isInYear);

    let content;
    if (isPending) {
        content = <HighlightListSkeleton />;
    } else if (!items.some(isInYear)) {
        content = <EmptyState icon={CircleAlert} title={`No highlights from ${year}`} />;
    } else if (inYear.length === 0) {
        content = <EmptyState icon={SearchX} title="No highlights match your search and filters" />;
    } else {
        // In a card like the opened "All highlights" box, so the rows look the same on both pages.
        content = (
            <Card className="p-2">
                <HighlightRowList artistName={artistName} items={inYear} label={listLabel} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {header}
            <HighlightToolbar search={search} onSearchChange={setSearch} />
            {content}
        </div>
    );
}
