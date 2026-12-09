import { useState } from "react";
import { useOutletContext } from "react-router";
import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { useLinks } from "@/hooks/useLinks";
import type { ArtistWithMembersDto } from "@/api/artists";
import type { LinkDto } from "@/types/types";
import { compareYearsNewestFirst, getPublishedYear } from "@/lib/published-year";
import { ArtistVideosTableWithActions } from "./artist-videos-table-with-actions";

function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

/**
 * Artist Videos Page.
 * Shows all "watched" videos for this artist: first all of them together, then organized by year.
 * URL: /artists/:artistSlug/videos
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: links = [] } = useLinks();
    const [expandedBoxes, setExpandedBoxes] = useState<Set<string>>(() => new Set());

    const watchedVideos = links.filter((link) => link.artistId === artist.id && link.status === "watched");
    const videosByYear = new Map<string, LinkDto[]>();
    watchedVideos.forEach((link) => {
        const year = getPublishedYear(link.publishedAt);
        if (!videosByYear.has(year)) {
            videosByYear.set(year, []);
        }
        videosByYear.get(year)!.push(link);
    });
    const years = Array.from(videosByYear.keys()).sort(compareYearsNewestFirst);

    if (watchedVideos.length === 0) {
        return <EmptyState icon={Video} title={`No watched videos found for ${artist.name}`} />;
    }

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

    return (
        <div className="space-y-3">
            <CollapsibleBox
                title="All videos"
                meta={videoCountLabel(watchedVideos.length)}
                label={`All videos (${watchedVideos.length})`}
                open={expandedBoxes.has(allVideosId)}
                onOpenChange={(open) => setBoxOpen(allVideosId, open)}
            >
                <ArtistVideosTableWithActions artist={artist} links={watchedVideos} />
            </CollapsibleBox>

            {years.map((year) => {
                const videosInYear = videosByYear.get(year) || [];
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
                        <ArtistVideosTableWithActions artist={artist} links={videosInYear} year={year} />
                    </CollapsibleBox>
                );
            })}
        </div>
    );
}
