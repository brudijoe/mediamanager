import { Tv } from "lucide-react";
import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { Badge } from "@/components/ui/badge";
import { channelPath } from "@/lib/channel-segment";
import { sortChannelsByType, youtubeChannelTypeLabel } from "@/lib/youtube-channel-type";

type ChannelListProps = {
    artist: ArtistWithMembersDto;
    /** All channels of the artist, or only those of one member. */
    channels: YouTubeChannelDto[];
    /** Name of the list for screen readers, e.g. "tripleS channels". */
    listLabel: string;
};

/**
 * One card per channel, like the members, on the artist's and on a member's channels page.
 * The whole card opens the channel page. "Add YouTube channel" sits in the toolbar.
 */
export function ChannelList({ artist, channels, listLabel }: ChannelListProps) {
    if (channels.length === 0) {
        return <EmptyState icon={Tv} color="channels" title="No YouTube channels yet" />;
    }

    return (
        <SectionCardGrid label={listLabel}>
            {sortChannelsByType(channels).map((channel) => (
                <SectionCard
                    key={channel.id}
                    to={channelPath(artist, channel.id)}
                    picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-16" />}
                    label={channel.name}
                    // The URL is on the channel page; the card stays short.
                >
                    <Badge variant="secondary">{youtubeChannelTypeLabel(channel.type)}</Badge>
                </SectionCard>
            ))}
        </SectionCardGrid>
    );
}
