import { Tv } from "lucide-react";
import type { EntertainmentChannelDto } from "@/api/entertainment";
import { AverageRating } from "@/components/common/average-rating";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { countLabel } from "@/lib/count-label";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import { isSeen, latestRatedYear } from "@/lib/seen-videos";
import type { VideoDto } from "@/types/types";
import { periodLabel } from "../period-label";

type ChannelWithRating = {
    channel: EntertainmentChannelDto;
    videoCount: number;
    ratedYear: ReturnType<typeof latestRatedYear>;
};

/** Best rating first, channels without one last; ties by name. */
function sortByRatingThenName(first: ChannelWithRating, second: ChannelWithRating): number {
    const firstRating = first.ratedYear?.rating ?? 0;
    const secondRating = second.ratedYear?.rating ?? 0;
    if (firstRating !== secondRating) {
        return secondRating - firstRating;
    }
    return first.channel.name.localeCompare(second.channel.name, undefined, { sensitivity: "base" });
}

/** This year's rating needs no year; an older one says which it is. */
function yearLabel(year: string | null): string | null {
    if (year === String(new Date().getFullYear())) {
        return null;
    }
    return periodLabel(year);
}

type EntertainmentChannelListProps = {
    channels: EntertainmentChannelDto[];
    videos: VideoDto[];
};

/** One card per channel, like the artists, with this year's rating and its change since last year. */
export function EntertainmentChannelList({ channels, videos }: EntertainmentChannelListProps) {
    const sortedChannels = channels
        .map((channel) => {
            const seenVideos = videos.filter((video) => video.entertainmentChannelId === channel.id && isSeen(video));
            return { channel, videoCount: seenVideos.length, ratedYear: latestRatedYear(seenVideos) };
        })
        .sort(sortByRatingThenName);

    return (
        <SectionCardGrid label="Channels">
            {sortedChannels.map(({ channel, videoCount, ratedYear }) => (
                <SectionCard
                    key={channel.id}
                    to={entertainmentChannelPath(channel.id)}
                    picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-12" />}
                    label={channel.name}
                    meta={(
                        <MetaLine
                            items={[
                                ratedYear && <AverageRating key="rating" period={ratedYear} label={yearLabel(ratedYear.key)} />,
                                countLabel(videoCount, "video", "videos"),
                            ]}
                        />
                    )}
                />
            ))}
        </SectionCardGrid>
    );
}
