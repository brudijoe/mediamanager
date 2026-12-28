import type { ReactNode } from "react";
import { Tv } from "lucide-react";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SubscribeButton } from "@/components/common/subscribe-button";
import { DetailBreadcrumb, type BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { Toolbar } from "@/components/layout/toolbar";
import { useSubscribableChannel } from "@/hooks/useSubscriptions";
import { formatGermanDate } from "@/lib/format-date";
import { displayYouTubeChannelUrl, isYouTubeMusicUrl } from "@/lib/youtube-channel-url";
import { SubscriptionSection } from "./subscription-section";

type ChannelPageLayoutProps = {
    channel: { name: string; url: string; imageFile: string | null; youtubeChannelId: string | null; createdAt: string };
    parents: BreadcrumbParent[];
    /** Edit and delete, right of the bell and the breadcrumb. */
    actions: ReactNode;
    /** Below the card, e.g. the videos of an Entertainment channel. */
    content?: ReactNode;
    /** The channel's own rows, as DetailRow elements, above "URL" and "Added". */
    children: ReactNode;
};

/**
 * The page of a YouTube channel, an artist's or one of Entertainment: one card like that of an artist's
 * details, and right of the breadcrumb what to do with the channel. A subscribed one ends with its "Subscription" (ADR 0053).
 */
export function ChannelPageLayout({ channel, parents, actions, content, children }: ChannelPageLayoutProps) {
    // Missing for a channel that cannot be subscribed to, e.g. one of YouTube Music.
    const { channel: subscribableChannel, loadedAt } = useSubscribableChannel(channel.youtubeChannelId);
    const openLabel = isYouTubeMusicUrl(channel.url) ? "Open on YouTube Music" : "Open on YouTube";

    return (
        <div className="space-y-6">
            <div className="space-y-3">
                {/* The breadcrumb already shows the name. */}
                <h1 className="sr-only">{channel.name}</h1>
                <Toolbar
                    action={(
                        <>
                            {/* First, so the other buttons do not move when it appears. */}
                            {subscribableChannel && <SubscribeButton channel={subscribableChannel} inHeader />}
                            {actions}
                        </>
                    )}
                >
                    <DetailBreadcrumb parents={parents} current={channel.name} />
                </Toolbar>
                <FactsCard
                    picture={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-20" />}
                >
                    {children}
                    <DetailRow label="URL">
                        <a
                            href={channel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={openLabel}
                            className="rounded-md break-all underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                            {displayYouTubeChannelUrl(channel.url)}
                        </a>
                        {/* -my-1: higher than a line of text, but the row stays as high as the others. */}
                        <CopyLinkButton url={channel.url} title={channel.name} variant="ghost" className="-my-1 ml-1" />
                    </DetailRow>
                    <DetailRow label="Added">{formatGermanDate(channel.createdAt.slice(0, 10))}</DetailRow>
                </FactsCard>
                {content}
            </div>
            {/* Last, so the videos above do not move down when it has loaded. */}
            {subscribableChannel?.subscription && (
                <SubscriptionSection
                    youtubeChannelId={subscribableChannel.youtubeChannelId}
                    subscription={subscribableChannel.subscription}
                    loadedAt={loadedAt}
                />
            )}
        </div>
    );
}
