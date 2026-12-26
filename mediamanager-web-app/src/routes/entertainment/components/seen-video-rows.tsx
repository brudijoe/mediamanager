import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { countLabel } from "@/lib/count-label";
import { entertainmentVideoPath } from "@/lib/entertainment-paths";
import { averageRating } from "@/lib/average-rating";
import { VideoRowList } from "@/routes/artists/components/videos/video-row-list";
import type { VideoDto } from "@/types/types";
import { topicsOf, useTopicNames } from "../topics";

/** "[8.2] · 12 videos · movies, games": the average rating of these videos, their number and topics. */
export function SeenVideosMeta({ videos }: { videos: VideoDto[] }) {
    const { topicNames } = useTopicNames();
    const rating = averageRating(videos);
    return (
        <MetaLine
            items={[
                rating !== null && <RatingBadge key="rating" kind="videos" rating={rating} />,
                countLabel(videos.length, "video", "videos"),
                topicsOf(videos, topicNames).map((topic) => topic.name).join(", "),
            ]}
        />
    );
}

/** Seen videos as rows. They stay below the channel, also when a video belongs to an artist, too. */
export function SeenVideoRows({ channelSegment, videos, label }: { channelSegment: string; videos: VideoDto[]; label: string }) {
    return <VideoRowList videos={videos} linkTo={(video) => entertainmentVideoPath(channelSegment, video.id)} label={label} />;
}
