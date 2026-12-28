import { Link } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { WrappingBadge } from "@/components/common/wrapping-badge";
import { findChannelOwner } from "@/lib/channel-owner";
import { channelPath } from "@/lib/channel-segment";
import { entertainmentChannelPath } from "@/lib/entertainment-paths";
import type { VideoDto } from "@/types/types";

type ChannelBadgeProps = {
    video: Pick<VideoDto, "channelName" | "artistChannelId" | "entertainmentChannelId">;
    /** All artists: a video can come from another artist's channel. */
    artists: ArtistWithMembersDto[];
};

/**
 * The channel that uploaded a video, linked to its page like a member. Most other channels
 * (TV shows, magazines) are not saved and have no page, so they stay plain text:
 * a badge would look like a link that leads nowhere.
 */
export function ChannelBadge({ video, artists }: ChannelBadgeProps) {
    const { channelName } = video;
    if (!channelName) {
        return <span>Channel unavailable</span>;
    }

    const owner = findChannelOwner(artists, video.artistChannelId);
    let channelPage: string | null = null;
    if (owner && video.artistChannelId !== null) {
        channelPage = channelPath(owner, video.artistChannelId);
    } else if (video.entertainmentChannelId !== null) {
        channelPage = entertainmentChannelPath(video.entertainmentChannelId);
    }
    if (!channelPage) {
        return <span>{channelName}</span>;
    }

    return <WrappingBadge variant="outline" render={<Link to={channelPage} />}>{channelName}</WrappingBadge>;
}
