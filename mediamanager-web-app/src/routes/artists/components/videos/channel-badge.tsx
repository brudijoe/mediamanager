import { Link } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { findArtistByChannelName, findChannelByName } from "@/lib/artist-by-channel";
import { channelPath } from "@/lib/slug";

type ChannelBadgeProps = {
    channelName: string | null;
    /** The video's artist. Their channel wins when several artists share one. */
    artist: ArtistWithMembersDto;
    /** All artists: a video can come from another artist's channel. */
    artists: ArtistWithMembersDto[];
};

/**
 * The channel that uploaded a video, linked to its page like a member. Most other channels
 * (TV shows, magazines) are not saved and have no page, so they stay plain text:
 * a badge would look like a link that leads nowhere.
 */
export function ChannelBadge({ channelName, artist, artists }: ChannelBadgeProps) {
    if (!channelName) {
        return <span>Channel unavailable</span>;
    }

    let owner: ArtistWithMembersDto | undefined = artist;
    let channel = findChannelByName(artist.youtubeChannels, channelName);
    if (!channel) {
        owner = findArtistByChannelName(artists, channelName);
        channel = owner && findChannelByName(owner.youtubeChannels, channelName);
    }
    if (!owner || !channel) {
        return <span>{channelName}</span>;
    }

    return (
        <Badge
            variant="outline"
            // A long channel name wraps inside the badge instead of being cut off.
            // py-px: one line stays 20px high, like every other badge.
            className="h-auto max-w-full shrink py-px whitespace-normal"
            render={<Link to={channelPath(owner.name, channel.id)} />}
        >
            <span className="min-w-0 break-words">{channelName}</span>
        </Badge>
    );
}
