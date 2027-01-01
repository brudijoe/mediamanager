import { Tag } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { VideoDto } from "@/types/types";
import { TagBadges } from "./tag-badges";
import { VideoRowList } from "./video-row-list";

type VideoInsightsProps = {
    /** The artist or member the page is about, for the names of the lists. */
    name: string;
    artistName: string;
    /** Counted by the backend (ADR 0055). A member's have no rating: most of their videos show the whole group. */
    keywords: { name: string; videoCount: number; rating?: number | null }[];
    /** The videos of the artist or member, for the rewatched ones. */
    videos: VideoDto[];
    isPending: boolean;
    /** The videos searched for a keyword. */
    searchPath: (keyword: string) => string;
};

/**
 * What the videos say about an artist or member, below the facts: how many videos have each
 * keyword (on the video or a highlight, counted once) with their average rating for an artist, and the videos watched again.
 */
export function VideoInsights({ name, artistName, keywords, videos, isPending, searchPath }: VideoInsightsProps) {
    if (isPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-24 w-full rounded-xl" />;
    }

    const rewatchedVideos = videos.filter((video) => video.rewatches.length > 0);
    const rewatchCount = rewatchedVideos.reduce((sum, video) => sum + video.rewatches.length, 0);

    if (keywords.length === 0 && rewatchCount === 0) {
        return <EmptyState icon={Tag} color="members" title="No keywords yet" />;
    }

    return (
        <div className="space-y-3">
            {keywords.length > 0 && (
                <Card>
                    <CardContent className="space-y-3">
                        <h2 className="text-xl font-semibold">Keywords</h2>
                        <TagBadges tags={keywords.map(({ name, videoCount, rating }) => ({ name, count: videoCount, rating }))} pathOf={searchPath} />
                    </CardContent>
                </Card>
            )}
            {rewatchCount > 0 && (
                <Card className="gap-2 p-2">
                    <h2 className="px-2 pt-2 text-xl font-semibold">
                        Rewatched <span className="tabular-nums text-muted-foreground">{rewatchCount}x</span>
                    </h2>
                    <VideoRowList artistName={artistName} videos={rewatchedVideos} order="rewatches" label={`Rewatched ${name} videos`} />
                </Card>
            )}
        </div>
    );
}
