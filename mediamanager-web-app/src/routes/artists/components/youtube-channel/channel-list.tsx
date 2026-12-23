import { Link } from "react-router";
import { Tv } from "lucide-react";
import type { YouTubeChannelDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { Badge } from "@/components/ui/badge";
import { MetaLine } from "@/components/common/meta-line";
import { Card } from "@/components/ui/card";
import { channelPath } from "@/lib/slug";
import { sortChannelsByType, youtubeChannelTypeLabel } from "@/lib/youtube-channel-type";

type ChannelListProps = {
    artistName: string;
    /** All channels of the artist, or only those of one member. */
    channels: YouTubeChannelDto[];
    /** Name of the list for screen readers, e.g. "tripleS channels". */
    listLabel: string;
};

/**
 * One card per channel, like the members, on the artist's and on a member's channels page.
 * The whole card opens the channel page. "Add YouTube channel" sits in the toolbar.
 */
export function ChannelList({ artistName, channels, listLabel }: ChannelListProps) {
    if (channels.length === 0) {
        return <EmptyState icon={Tv} color="channels" title="No YouTube channels yet" />;
    }

    return (
        <ul aria-label={listLabel} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sortChannelsByType(channels).map((channel) => (
                <li key={channel.id}>
                    <Card className="h-full p-0">
                        <Link
                            to={channelPath(artistName, channel.id)}
                            className="flex h-full items-center gap-3 rounded-xl p-4 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                        >
                            <ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-12" />
                            <span className="min-w-0 flex-1">
                                <span className="block break-words font-semibold leading-snug">{channel.name}</span>
                                {/* The URL is on the channel page; the card stays short. */}
                                <MetaLine items={[<Badge key="type" variant="secondary">{youtubeChannelTypeLabel(channel.type)}</Badge>]} />
                            </span>
                        </Link>
                    </Card>
                </li>
            ))}
        </ul>
    );
}
