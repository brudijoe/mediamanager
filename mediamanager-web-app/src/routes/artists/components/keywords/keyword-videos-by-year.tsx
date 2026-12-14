import { useState } from "react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { groupByPublishedYear } from "@/lib/published-year";
import type { VideoDto } from "@/types/types";
import { ArtistVideosTableWithActions } from "../videos/artist-videos-table-with-actions";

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
 * Every year uses the same table as the artist's video page, so all actions are available here too.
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
                    <ArtistVideosTableWithActions artist={artist} videos={yearVideos} year={year} />
                </CollapsibleBox>
            ))}
        </section>
    );
}
