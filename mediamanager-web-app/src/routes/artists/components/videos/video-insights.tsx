import { Tag } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";
import { countTags } from "@/lib/count-tags";
import { tagRating } from "@/lib/average-rating";
import { videoTags } from "@/lib/tag-groups";
import type { VideoDto } from "@/types/types";
import { TagBadges } from "./tag-badges";
import { VideoRowList } from "./video-row-list";

/** The video with only the highlights the member is in: a scene of others says nothing about the member. */
function withHighlightsOf(video: VideoDto, memberId: number): VideoDto {
    const highlights = (video.highlights ?? []).filter((highlight) => highlight.members.some((member) => member.id === memberId));
    return { ...video, highlights };
}

type VideoInsightsProps = {
    /** The artist or member the page is about, for the names of the lists. */
    name: string;
    artistName: string;
    /** The videos of the artist or member. */
    videos: VideoDto[];
    isPending: boolean;
    /** On a member's page: counts only the keywords of their own highlights. */
    memberId?: number;
    /** The videos searched for a keyword. */
    searchPath: (keyword: string) => string;
};

/**
 * What the videos say about an artist or member, below the facts: how many videos have each
 * keyword (on the video or a highlight, counted once) with their average rating for an artist, and the videos watched again.
 */
export function VideoInsights({ name, artistName, videos, isPending, memberId, searchPath }: VideoInsightsProps) {
    const { data: allTags, isPending: tagsPending } = useKeywords();

    if (isPending || tagsPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-24 w-full rounded-xl" />;
    }

    const keywordsOf = (video: VideoDto) => {
        let countedVideo = video;
        if (memberId !== undefined) {
            countedVideo = withHighlightsOf(video, memberId);
        }
        // Leaves out the topics and moments of a show the artist was in.
        return videoTags(countedVideo, allTags).find(({ group }) => group === "artists")?.names ?? [];
    };
    const keywords = countTags(videos.map(keywordsOf)).map((keyword) => {
        // Not for a member: most of their videos show the whole group, so the ratings say little about them.
        if (memberId !== undefined) {
            return keyword;
        }
        return { ...keyword, rating: tagRating(videos.filter((video) => keywordsOf(video).includes(keyword.name))) };
    });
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
                        <TagBadges tags={keywords} pathOf={searchPath} />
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
