import { Tv } from "lucide-react";
import { NameLink } from "@/components/common/name-link";
import { ProfilePicture } from "@/components/common/profile-picture";
import { LinkRow, RowListCard } from "@/components/common/row-list";
import { SubscribeButton } from "@/components/common/subscribe-button";
import { Badge } from "@/components/ui/badge";
import { subscribedChannelPath } from "@/lib/channel-segment";
import { artistPath } from "@/lib/slug";
import { youtubeChannelTypeLabel } from "@/lib/youtube-channel-type";
import type { ArtistGroup } from "../artist-groups";
import { subscriptionLabels } from "../rules";

/** One artist with its channels: a row opens the channel's page with its rules, its bell subscribes. */
export function ArtistChannelsCard({ group }: { group: ArtistGroup }) {
    return (
        <RowListCard
            title={<NameLink to={artistPath(group.name)}>{group.name}</NameLink>}
            meta={group.channels.length > 1 && `${group.channels.length} channels`}
            label={`${group.name} channels`}
        >
            {group.channels.map(({ channel, type }) => (
                <LinkRow
                    key={channel.youtubeChannelId}
                    to={subscribedChannelPath(channel.name, group.name)}
                    picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-12" decorative />}
                    title={channel.name}
                    meta={[
                        <Badge key="type" variant="secondary">{youtubeChannelTypeLabel(type)}</Badge>,
                        channel.subscription?.lastCheckFailed && <span key="check" className="text-warning">Check failed</span>,
                        ...subscriptionLabels(channel.subscription),
                    ]}
                    action={<SubscribeButton channel={channel} />}
                />
            ))}
        </RowListCard>
    );
}
