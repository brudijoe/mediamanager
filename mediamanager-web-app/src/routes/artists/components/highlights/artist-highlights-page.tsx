import { useState } from "react";
import { useLocation, useOutletContext, useParams } from "react-router";
import { CircleAlert, SearchX, Sparkles } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useVideos } from "@/hooks/useVideos";
import { getPublishedYear, groupByPublishedYear } from "@/lib/published-year";
import { matchesRatingFilter } from "@/lib/rating";
import { artistYearPath, yearFromSegment } from "@/lib/slug";
import { artistBreadcrumbParents, artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { RatingFilters } from "../rating-filter";
import { useRatingParam } from "../rating-filter-params";
import { HighlightRowList } from "./highlight-row-list";
import { matchesHighlightSearch } from "./highlight-search";
import { watchedHighlightsOf, type HighlightWithVideo } from "./highlight-with-video";

/** "1 highlight", "12 highlights". */
function highlightCountLabel(count: number): string {
    if (count === 1) {
        return "1 highlight";
    }
    return `${count} highlights`;
}

function HighlightListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading highlights">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/** Search and "Filters" of both highlight pages, in one toolbar row. */
function HighlightToolbar({ search, onSearchChange }: { search: string; onSearchChange: (search: string) => void }) {
    return (
        <Toolbar filters={<RatingFilters paramName="highlightRating" />}>
            <ToolbarSearch label="Search highlights" value={search} onChange={onSearchChange} />
        </Toolbar>
    );
}

/** The highlights of the artist's watched videos with the search and the rating filter applied. */
function useMatchingHighlights(artistId: number, search: string) {
    const { data: videos = [], isPending } = useVideos();
    // Chosen in "Filters"; kept in the URL, so it stays when opening a year.
    const { rating } = useRatingParam("highlightRating");

    const allHighlights = watchedHighlightsOf(videos, artistId);
    const matchingHighlights = allHighlights.filter((item) => {
        return matchesHighlightSearch(item, search) && matchesRatingFilter(item.highlight.rating, rating);
    });
    return { allHighlights, matchingHighlights, isPending };
}

/** Highlights are grouped by the year their video was published, like the videos. */
function publishedAtOf(item: HighlightWithVideo): string | null {
    return item.video.publishedAt;
}

/**
 * "/artists/:artist/highlights": all highlights of the watched videos in one box, then one link
 * per year, like the artist's videos.
 */
export function ArtistHighlightsPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const location = useLocation();
    const [allOpen, setAllOpen] = useState(false);
    const [search, setSearch] = useState("");
    const { allHighlights, matchingHighlights, isPending } = useMatchingHighlights(artist.id, search);

    // A search wants to see its results, not a closed box: it opens "All highlights", and
    // clearing it closes the box again, back to the overview by year.
    function changeSearch(nextSearch: string) {
        setSearch(nextSearch);
        setAllOpen(nextSearch.trim() !== "");
    }

    let content;
    if (isPending) {
        content = <HighlightListSkeleton />;
    } else if (allHighlights.length === 0) {
        content = <EmptyState icon={Sparkles} color="highlights" title={`No highlights found for ${artist.name}`} />;
    } else if (matchingHighlights.length === 0) {
        content = <EmptyState icon={SearchX} title="No highlights match your search and filters" />;
    } else {
        const groups = groupByPublishedYear(matchingHighlights, publishedAtOf);
        content = (
            <div className="space-y-3">
                <CollapsibleBox
                    title="All highlights"
                    meta={highlightCountLabel(matchingHighlights.length)}
                    label={`All highlights (${matchingHighlights.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <HighlightRowList artistName={artist.name} items={matchingHighlights} label={`All ${artist.name} highlights`} />
                </CollapsibleBox>
                {groups.map(({ year, items }) => (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={highlightCountLabel(items.length)}
                        label={`${year} highlights (${items.length})`}
                        // The search keeps the rating filter, so the year opens filtered the same way.
                        to={artistYearPath(artist.name, "highlights", year) + location.search}
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Highlights"
                title={`${artist.name} highlights`}
            />
            <HighlightToolbar search={search} onSearchChange={changeSearch} />
            {content}
        </div>
    );
}

/** "/artists/:artist/highlights/2026": the highlights of the videos published in one year. */
export function ArtistHighlightYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const [search, setSearch] = useState("");
    const { allHighlights, matchingHighlights, isPending } = useMatchingHighlights(artist.id, search);

    const isInYear = (item: HighlightWithVideo) => getPublishedYear(publishedAtOf(item)) === year;
    const highlightsInYear = matchingHighlights.filter(isInYear);

    let content;
    if (isPending) {
        content = <HighlightListSkeleton />;
    } else if (!allHighlights.some(isInYear)) {
        content = <EmptyState icon={CircleAlert} title={`No highlights from ${year}`} />;
    } else if (highlightsInYear.length === 0) {
        content = <EmptyState icon={SearchX} title="No highlights match your search and filters" />;
    } else {
        // In a card like the opened "All highlights" box, so the rows look the same on both pages.
        content = (
            <Card className="p-2">
                <HighlightRowList artistName={artist.name} items={highlightsInYear} label={`${artist.name} highlights from ${year}`} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistSectionParents(artist.name, "highlights")}
                current={year}
                title={`${artist.name} highlights from ${year}`}
            />
            <HighlightToolbar search={search} onSearchChange={setSearch} />
            {content}
        </div>
    );
}
