import { useState } from "react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { groupByPublishedYear } from "@/lib/published-year";
import type { VideoDto } from "@/types/types";
import { VideoRowList } from "../videos/video-row-list";

function videoCountLabel(count: number) {
    if (count === 1) {
        return "1 video";
    }
    return `${count} videos`;
}

type KeywordVideosByYearProps = {
    artist: ArtistWithMembersDto;
    videos: VideoDto[];
};

/**
 * "Videos by Year" section of the keyword page.
 * Every year uses the same rows as the artist's Videos tab; a row opens the video page.
 */
export function KeywordVideosByYear({ artist, videos }: KeywordVideosByYearProps) {
    const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});
    const groups = groupByPublishedYear(videos, (video) => video.publishedAt);

    return (
        <section className="space-y-3">
            <h2 className="text-xl font-semibold">Videos by Year</h2>
            {groups.map(({ year, items: yearVideos }) => (
                <CollapsibleBox
                    key={year}
                    title={year}
                    meta={videoCountLabel(yearVideos.length)}
                    label={`${year} videos (${yearVideos.length})`}
                    open={expandedYears[year] ?? false}
                    onOpenChange={(open) => setExpandedYears((prev) => ({ ...prev, [year]: open }))}
                >
                    <VideoRowList artistName={artist.name} videos={yearVideos} label={`${artist.name} videos from ${year}`} />
                </CollapsibleBox>
            ))}
        </section>
    );
}
