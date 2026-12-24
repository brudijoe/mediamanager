import { AverageRating } from "@/components/common/average-rating";
import { MetaLine } from "@/components/common/meta-line";
import { countLabel } from "@/lib/count-label";
import { entertainmentVideoPath } from "@/lib/entertainment-paths";
import type { SeenPeriod } from "@/lib/seen-videos";
import { VideoRowList } from "@/routes/artists/components/videos/video-row-list";
import type { VideoDto } from "@/types/types";

/** "[8.2] +0.4 · 12 videos" of a year or month. */
export function PeriodMeta({ period }: { period: Omit<SeenPeriod<VideoDto>, "key"> }) {
    return (
        <MetaLine
            items={[
                period.rating !== null && <AverageRating key="rating" period={period} />,
                countLabel(period.videos.length, "video", "videos"),
            ]}
        />
    );
}

/** Seen videos as rows. They stay below the channel, also when a video belongs to an artist, too. */
export function SeenVideoRows({ channelId, videos, label }: { channelId: number; videos: VideoDto[]; label: string }) {
    return <VideoRowList videos={videos} linkTo={(video) => entertainmentVideoPath(channelId, video.id)} label={label} />;
}
