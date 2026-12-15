import { useState } from "react";
import { useOutletContext } from "react-router";
import { Search, SearchX, Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { useVideos } from "@/hooks/useVideos";
import type { ArtistWithMembersDto } from "@/api/artists";
import { groupByPublishedYear } from "@/lib/published-year";
import { matchesRatingFilter } from "@/lib/rating";
import { useVideoRatingParam } from "./video-filter-params";
import { matchesVideoSearch } from "./video-search";
import { VideoRowList } from "./video-row-list";

function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

/**
 * Videos tab of the artist page: all "watched" videos, first all of them together, then by year.
 * Each row opens the video's own page.
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [] } = useVideos();
    const [expandedBoxes, setExpandedBoxes] = useState<Set<string>>(() => new Set());
    const [search, setSearch] = useState("");
    // Chosen in "Filters" in the artist page's toolbar.
    const { videoRating } = useVideoRatingParam();

    const watchedVideos = videos.filter((video) => video.artistId === artist.id && video.status === "watched");
    if (watchedVideos.length === 0) {
        return <EmptyState icon={Video} title={`No watched videos found for ${artist.name}`} />;
    }

    const matchingVideos = watchedVideos.filter((video) => {
        return matchesVideoSearch(video, search) && matchesRatingFilter(video.rating, videoRating);
    });
    const groups = groupByPublishedYear(matchingVideos, (video) => video.publishedAt);

    // The artist id is part of the key: switching artists keeps this component mounted,
    // so the next artist would otherwise open with the same boxes expanded.
    const allVideosId = `${artist.id}-all`;

    function setBoxOpen(boxId: string, open: boolean) {
        const next = new Set(expandedBoxes);
        if (open) {
            next.add(boxId);
        } else {
            next.delete(boxId);
        }
        setExpandedBoxes(next);
    }

    let content = (
        <>
            <CollapsibleBox
                title="All videos"
                meta={videoCountLabel(matchingVideos.length)}
                label={`All videos (${matchingVideos.length})`}
                open={expandedBoxes.has(allVideosId)}
                onOpenChange={(open) => setBoxOpen(allVideosId, open)}
            >
                <VideoRowList artistName={artist.name} videos={matchingVideos} label={`All ${artist.name} videos`} />
            </CollapsibleBox>

            {groups.map(({ year, items: videosInYear }) => {
                const yearId = `${artist.id}-${year}`;
                return (
                    <CollapsibleBox
                        key={yearId}
                        title={year}
                        meta={videoCountLabel(videosInYear.length)}
                        label={`${year} videos (${videosInYear.length})`}
                        open={expandedBoxes.has(yearId)}
                        onOpenChange={(open) => setBoxOpen(yearId, open)}
                    >
                        <VideoRowList
                            artistName={artist.name}
                            videos={videosInYear}
                            label={`${artist.name} videos from ${year}`}
                        />
                    </CollapsibleBox>
                );
            })}
        </>
    );
    if (matchingVideos.length === 0) {
        content = <EmptyState icon={SearchX} title="No videos match your search and filters" />;
    }

    return (
        <div className="space-y-3">
            {/* One search for all boxes, like on the artists page. */}
            <InputGroup>
                <InputGroupInput
                    type="search"
                    aria-label="Search members and keywords"
                    placeholder="Search members and keywords"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <InputGroupAddon>
                    <Search aria-hidden="true" />
                </InputGroupAddon>
            </InputGroup>
            {content}
        </div>
    );
}
