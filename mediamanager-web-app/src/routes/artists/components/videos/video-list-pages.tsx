import { useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { CircleAlert, SearchX, Video } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { LinkBox } from "@/components/common/link-box";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublishedYear, groupByPublishedYear } from "@/lib/published-year";
import { matchesRatingFilter } from "@/lib/rating";
import { averageRating } from "@/lib/average-rating";
import type { VideoDto } from "@/types/types";
import { RatingFilters } from "../rating-filter";
import { useRatingParam } from "../rating-filter-params";
import { useSearchParam } from "../search-param";
import { matchesVideoSearch } from "./video-search";
import { VideoRowList } from "./video-row-list";

function VideoListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading videos">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/** Search and "Filters" of every video list, in one toolbar row. */
function VideoToolbar({ search, onSearchChange }: { search: string; onSearchChange: (search: string) => void }) {
    return (
        <Toolbar filters={<RatingFilters paramName="videoRating" />}>
            <ToolbarSearch label="Search videos" value={search} onChange={onSearchChange} />
        </Toolbar>
    );
}

/** The videos that match the search and the rating chosen in "Filters" (kept in the URL). */
function useMatchingVideos(videos: VideoDto[], search: string): VideoDto[] {
    const { rating } = useRatingParam("videoRating");
    return videos.filter((video) => matchesVideoSearch(video, search) && matchesRatingFilter(video.rating, rating));
}

type VideosOverviewProps = {
    /** The artist of the page. */
    artistName: string;
    /** Every video of the page, before the search and the filter. */
    videos: VideoDto[];
    isPending: boolean;
    /** The page's breadcrumb, e.g. `ArtistSectionHeader`. */
    header: ReactNode;
    /** Shown when there are no videos at all, e.g. "No videos featuring ChaeWon yet". */
    emptyTitle: string;
    /** Names the list in "All videos" for screen readers, e.g. "All tripleS videos". */
    listLabel: string;
    /** The counts of a box, e.g. "43 videos · 27 highlights"; the average rating is added before them. */
    metaOf: (videos: VideoDto[]) => string;
    /** The page of one year, e.g. "/artists/triples/videos/2026". */
    yearPath: (year: string) => string;
};

/**
 * All videos in one box, then one link per year. Used for an artist and for a member,
 * so both look and search the same.
 */
export function VideosOverview({ artistName, videos, isPending, header, emptyTitle, listLabel, metaOf, yearPath }: VideosOverviewProps) {
    const location = useLocation();
    const { search, setSearch } = useSearchParam();
    // Open right away when the page starts with a search, e.g. from a keyword badge.
    const [allOpen, setAllOpen] = useState(search.trim() !== "");
    const matching = useMatchingVideos(videos, search);

    // A search wants to see its results, not a closed box: it opens "All videos", and
    // clearing it closes the box again, back to the overview by year.
    function changeSearch(nextSearch: string) {
        setSearch(nextSearch);
        setAllOpen(nextSearch.trim() !== "");
    }

    let content;
    if (isPending) {
        content = <VideoListSkeleton />;
    } else if (videos.length === 0) {
        content = <EmptyState icon={Video} color="videos" title={emptyTitle} />;
    } else if (matching.length === 0) {
        content = <EmptyState icon={SearchX} title="No videos match your search and filters" />;
    } else {
        // Like the counts, the average is that of the videos shown, also after a search.
        const boxMeta = (shownVideos: VideoDto[]) => {
            const rating = averageRating(shownVideos);
            return <MetaLine items={[rating !== null && <RatingBadge key="rating" kind="videos" rating={rating} />, metaOf(shownVideos)]} />;
        };
        const groups = groupByPublishedYear(matching, (video) => video.publishedAt);
        content = (
            <div className="space-y-3">
                <CollapsibleBox
                    title="All videos"
                    meta={boxMeta(matching)}
                    label={`All videos (${matching.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <VideoRowList artistName={artistName} videos={matching} label={listLabel} />
                </CollapsibleBox>
                {groups.map(({ year, items }) => (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={boxMeta(items)}
                        label={`${year} videos (${items.length})`}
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
            <VideoToolbar search={search} onSearchChange={changeSearch} />
            {content}
        </div>
    );
}

type VideosOfYearProps = {
    artistName: string;
    videos: VideoDto[];
    isPending: boolean;
    /** The year as the breadcrumb shows it: "2026" or "Unknown year". */
    year: string;
    header: ReactNode;
    /** Shown when the year has no videos, e.g. "No watched videos from 2026". */
    emptyTitle: string;
    /** Names the list for screen readers, e.g. "tripleS videos from 2026". */
    listLabel: string;
};

/** The videos published in one year, with the same search and filter. */
export function VideosOfYear({ artistName, videos, isPending, year, header, emptyTitle, listLabel }: VideosOfYearProps) {
    const { search, setSearch } = useSearchParam();
    const matching = useMatchingVideos(videos, search);

    const isInYear = (video: VideoDto) => getPublishedYear(video.publishedAt) === year;
    const inYear = matching.filter(isInYear);

    let content;
    if (isPending) {
        content = <VideoListSkeleton />;
    } else if (!videos.some(isInYear)) {
        content = <EmptyState icon={CircleAlert} title={emptyTitle} />;
    } else if (inYear.length === 0) {
        content = <EmptyState icon={SearchX} title="No videos match your search and filters" />;
    } else {
        // In a card like the opened "All videos" box, so the rows look the same on both pages.
        content = (
            <Card className="p-2">
                <VideoRowList artistName={artistName} videos={inYear} label={listLabel} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {header}
            <VideoToolbar search={search} onSearchChange={setSearch} />
            {content}
        </div>
    );
}
