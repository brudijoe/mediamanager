import { useState } from "react";
import { useLocation, useOutletContext, useParams } from "react-router";
import { CircleAlert, SearchX, Video } from "lucide-react";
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
import type { VideoDto } from "@/types/types";
import { artistBreadcrumbParents, artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { RatingFilters } from "../rating-filter";
import { useRatingParam } from "../rating-filter-params";
import { useSearchParam } from "../search-param";
import { matchesVideoSearch } from "./video-search";
import { VideoRowList } from "./video-row-list";

function countLabel(count: number, singular: string, plural: string): string {
    if (count === 1) {
        return `1 ${singular}`;
    }
    return `${count} ${plural}`;
}

/** "43 videos · 27 highlights", the same counts as the Videos card on the artist page. */
function videoMeta(videos: VideoDto[]): string {
    const highlightCount = videos.reduce((sum, video) => sum + (video.highlights?.length ?? 0), 0);
    return `${countLabel(videos.length, "video", "videos")} · ${countLabel(highlightCount, "highlight", "highlights")}`;
}

function VideoListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading videos">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/** Search and "Filters" of both video pages, in one toolbar row. */
function VideoToolbar({ search, onSearchChange }: { search: string; onSearchChange: (search: string) => void }) {
    return (
        <Toolbar filters={<RatingFilters paramName="videoRating" />}>
            <ToolbarSearch label="Search videos" value={search} onChange={onSearchChange} />
        </Toolbar>
    );
}

/** The artist's watched videos with the search and the rating filter applied. */
function useMatchingVideos(artistId: number, search: string) {
    const { data: videos = [], isPending } = useVideos();
    // Chosen in "Filters"; kept in the URL, so it stays when opening a year.
    const { rating: videoRating } = useRatingParam("videoRating");

    const watchedVideos = videos.filter((video) => video.artistId === artistId && video.status === "watched");
    const matchingVideos = watchedVideos.filter((video) => {
        return matchesVideoSearch(video, search) && matchesRatingFilter(video.rating, videoRating);
    });
    return { watchedVideos, matchingVideos, isPending };
}

/**
 * "/artists/:artist/videos": all watched videos in one box, then one link per year.
 * A year opens its own page, which the breadcrumb of a video leads back to.
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const location = useLocation();
    const { search, setSearch } = useSearchParam();
    // Open right away when the page starts with a search, e.g. from a keyword badge.
    const [allOpen, setAllOpen] = useState(search.trim() !== "");
    const { watchedVideos, matchingVideos, isPending } = useMatchingVideos(artist.id, search);

    // A search wants to see its results, not a closed box: it opens "All videos", and
    // clearing it closes the box again, back to the overview by year.
    function changeSearch(nextSearch: string) {
        setSearch(nextSearch);
        setAllOpen(nextSearch.trim() !== "");
    }

    let content;
    if (isPending) {
        content = <VideoListSkeleton />;
    } else if (watchedVideos.length === 0) {
        content = <EmptyState icon={Video} color="videos" title={`No watched videos found for ${artist.name}`} />;
    } else if (matchingVideos.length === 0) {
        content = <EmptyState icon={SearchX} title="No videos match your search and filters" />;
    } else {
        const groups = groupByPublishedYear(matchingVideos, (video) => video.publishedAt);
        content = (
            <div className="space-y-3">
                <CollapsibleBox
                    title="All videos"
                    meta={videoMeta(matchingVideos)}
                    label={`All videos (${matchingVideos.length})`}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                >
                    <VideoRowList artistName={artist.name} videos={matchingVideos} label={`All ${artist.name} videos`} />
                </CollapsibleBox>
                {groups.map(({ year, items }) => (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={videoMeta(items)}
                        label={`${year} videos (${items.length})`}
                        // The URL keeps the search and the rating filter, so the year opens filtered the same way.
                        to={artistYearPath(artist.name, "videos", year) + location.search}
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistBreadcrumbParents(artist.name)}
                current="Videos"
                title={`${artist.name} videos`}
            />
            <VideoToolbar search={search} onSearchChange={changeSearch} />
            {content}
        </div>
    );
}

/** "/artists/:artist/videos/2026": the watched videos of one year. */
export function ArtistVideoYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const { search, setSearch } = useSearchParam();
    const { watchedVideos, matchingVideos, isPending } = useMatchingVideos(artist.id, search);

    const isInYear = (video: VideoDto) => getPublishedYear(video.publishedAt) === year;
    const videosInYear = matchingVideos.filter(isInYear);

    let content;
    if (isPending) {
        content = <VideoListSkeleton />;
    } else if (!watchedVideos.some(isInYear)) {
        content = <EmptyState icon={CircleAlert} title={`No watched videos from ${year}`} />;
    } else if (videosInYear.length === 0) {
        content = <EmptyState icon={SearchX} title="No videos match your search and filters" />;
    } else {
        // In a card like the opened "All videos" box, so the rows look the same on both pages.
        content = (
            <Card className="p-2">
                <VideoRowList artistName={artist.name} videos={videosInYear} label={`${artist.name} videos from ${year}`} />
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={artistSectionParents(artist.name, "videos")}
                current={year}
                title={`${artist.name} videos from ${year}`}
            />
            <VideoToolbar search={search} onSearchChange={setSearch} />
            {content}
        </div>
    );
}
