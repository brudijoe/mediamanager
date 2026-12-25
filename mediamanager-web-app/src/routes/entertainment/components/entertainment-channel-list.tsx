import { Tv } from "lucide-react";
import type { EntertainmentChannelDto } from "@/api/entertainment";
import { RatingBadge } from "@/components/common/rating-badge";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { Badge } from "@/components/ui/badge";
import { TagText } from "@/components/common/tag-text";
import { countLabel } from "@/lib/count-label";
import type { CountedTag } from "@/lib/count-tags";
import { channelSegment, entertainmentChannelPath } from "@/lib/entertainment-paths";
import { averageRating, isSeen } from "@/lib/seen-videos";
import type { VideoDto } from "@/types/types";
import { topicsOf } from "../topics";

/** The most frequent ones; more would make one card much higher than the others. */
const MAX_TOPICS = 3;

type ChannelWithRating = {
    channel: EntertainmentChannelDto;
    videoCount: number;
    topics: CountedTag[];
    rating: number | null;
};

/** Best rating first, channels without one last; ties by name. */
function sortByRatingThenName(first: ChannelWithRating, second: ChannelWithRating): number {
    const firstRating = first.rating ?? 0;
    const secondRating = second.rating ?? 0;
    if (firstRating !== secondRating) {
        return secondRating - firstRating;
    }
    return first.channel.name.localeCompare(second.channel.name, undefined, { sensitivity: "base" });
}

type EntertainmentChannelListProps = {
    channels: EntertainmentChannelDto[];
    /** Also those the search left out: a name shared by two channels cannot be in the URL. */
    allChannels: EntertainmentChannelDto[];
    videos: VideoDto[];
    topicNames: string[];
};

/** One card per channel, like the artists, with the average rating of its seen videos. */
export function EntertainmentChannelList({ channels, allChannels, videos, topicNames }: EntertainmentChannelListProps) {
    const sortedChannels = channels
        .map((channel) => {
            const seenVideos = videos.filter((video) => video.entertainmentChannelId === channel.id && isSeen(video));
            return {
                channel,
                videoCount: seenVideos.length,
                topics: topicsOf(seenVideos, topicNames).slice(0, MAX_TOPICS),
                rating: averageRating(seenVideos),
            };
        })
        .sort(sortByRatingThenName);

    return (
        <SectionCardGrid label="Channels">
            {sortedChannels.map(({ channel, videoCount, topics, rating }) => (
                <SectionCard
                    key={channel.id}
                    to={entertainmentChannelPath(channelSegment(channel, allChannels))}
                    picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-12" />}
                    label={channel.name}
                    meta={countLabel(videoCount, "video", "videos")}
                >
                    {/* The rating below the info line, like on an artist's card, and in one row with the topics. */}
                    <div className="mt-1 flex flex-wrap gap-1">
                        {rating !== null && <RatingBadge rating={rating} kind="videos" />}
                        {topics.length > 0 && (
                            <ul aria-label="Topics" className="flex flex-wrap gap-1">
                                {topics.map((topic) => (
                                    <li key={topic.name} className="flex"><Badge variant="secondary"><TagText tag={topic} /></Badge></li>
                                ))}
                            </ul>
                        )}
                    </div>
                </SectionCard>
            ))}
        </SectionCardGrid>
    );
}
