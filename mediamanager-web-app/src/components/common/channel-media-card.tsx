import type { ReactNode } from "react";
import { ExternalLink, Tv } from "lucide-react";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DetailMediaCard, DetailRow } from "@/components/common/detail-card";
import { ProfilePicture } from "@/components/common/profile-picture";
import { buttonVariants } from "@/components/ui/button";
import { formatGermanDate } from "@/lib/format-date";
import { displayYouTubeChannelUrl, isYouTubeMusicUrl } from "@/lib/youtube-channel-url";

type ChannelMediaCardProps = {
    channel: { name: string; url: string; imageFile: string | null; createdAt: string };
    /** Edit and delete, right of the open and copy link icons. */
    actions: ReactNode;
    /** The channel's own rows, as DetailRow elements, above "URL" and "Added". */
    children: ReactNode;
};

/** The card of a YouTube channel's page: picture, name, facts and links. For an artist's channels and Entertainment. */
export function ChannelMediaCard({ channel, actions, children }: ChannelMediaCardProps) {
    const openLabel = isYouTubeMusicUrl(channel.url) ? "Open on YouTube Music" : "Open on YouTube";

    return (
        <DetailMediaCard
            title={channel.name}
            actions={(
                <>
                    {/* A real link (not a Button with an <a>), so it keeps the link role. */}
                    <a
                        href={channel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={openLabel}
                        title={openLabel}
                        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                    >
                        <ExternalLink aria-hidden="true" />
                    </a>
                    <CopyLinkButton url={channel.url} title={channel.name} variant="ghost" />
                    {actions}
                </>
            )}
            media={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-32" />}
        >
            {children}
            <DetailRow label="URL">
                <span className="break-all">{displayYouTubeChannelUrl(channel.url)}</span>
            </DetailRow>
            <DetailRow label="Added">{formatGermanDate(channel.createdAt.slice(0, 10))}</DetailRow>
        </DetailMediaCard>
    );
}
