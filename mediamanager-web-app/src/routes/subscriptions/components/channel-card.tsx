import { Tv } from "lucide-react";
import type { SubscribableChannelDto } from "@/api/subscriptions";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard } from "@/components/common/section-card";
import { SubscribeButton } from "@/components/common/subscribe-button";
import { subscribedChannelPath } from "@/lib/channel-segment";
import { subscriptionLabels } from "../rules";

/** A channel that belongs to no artist: the card opens its page with its rules, the bell subscribes. */
export function ChannelCard({ channel }: { channel: SubscribableChannelDto }) {
    const { subscription } = channel;

    return (
        <SectionCard
            to={subscribedChannelPath(channel.name, undefined)}
            picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-16" decorative />}
            label={channel.name}
            // undefined, not null: without an info line the name sits in the middle of the card.
            meta={subscription === null ? undefined : (
                <MetaLine
                    items={[
                        subscription.lastCheckFailed && <span className="text-warning">Check failed</span>,
                        ...subscriptionLabels(subscription),
                    ]}
                />
            )}
            action={<SubscribeButton channel={channel} />}
        />
    );
}
