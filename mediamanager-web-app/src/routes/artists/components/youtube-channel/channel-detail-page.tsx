import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, ExternalLink, Tv } from "lucide-react";
import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DetailCard, DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { useUpdateYouTubeChannel } from "@/hooks/useArtists";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath } from "@/lib/slug";
import { displayYouTubeChannelUrl } from "@/lib/youtube-channel-url";
import { youtubeChannelTypeLabel } from "@/lib/youtube-channel-type";
import { artistBreadcrumbParents } from "../artist/artist-breadcrumb";
import { YouTubeChannelFormDialog } from "./channel-form-dialog";
import { DeleteChannelSection } from "./delete-channel-section";

/**
 * One YouTube channel of an artist: picture, link and "Edit channel".
 * URL: /artists/:artistSlug/channels/:channelId
 */
export function ChannelDetailPage() {
    const { channelId } = useParams<{ channelId: string }>();
    // The channels come with the artist, which the layout has already loaded.
    const artist = useOutletContext<ArtistWithMembersDto>();
    const channel = artist.youtubeChannels.find((item) => item.id === Number(channelId));

    if (!channel) {
        return <EmptyState icon={CircleAlert} title="Channel not found" />;
    }

    return <ChannelDetails artist={artist} channel={channel} />;
}

function ChannelDetails({ artist, channel }: { artist: ArtistWithMembersDto; channel: YouTubeChannelDto }) {
    const navigate = useNavigate();
    const update = useUpdateYouTubeChannel();
    const channelsTab = artistPath(artist.name, "channels");

    return (
        <div className="space-y-6">
            <DetailBreadcrumb
                parents={[...artistBreadcrumbParents(artist.name), { label: "Channels", to: channelsTab }]}
                current={channel.name}
                action={
                    <YouTubeChannelFormDialog
                        artistId={artist.id}
                        channel={channel}
                        isPending={update.isPending}
                        error={update.error?.message}
                        onSave={(_, input, onSuccess) => update.mutate({ id: channel.id, ...input }, { onSuccess })}
                        deleteSection={(
                            <DeleteChannelSection
                                channel={channel}
                                onDeleted={() => navigate(channelsTab, { replace: true })}
                            />
                        )}
                    />
                }
            />

            <PageHeader title={channel.name} />

            <DetailCard
                media={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-32" />}
            >
                <DetailRow label="Type">{youtubeChannelTypeLabel(channel.type)}</DetailRow>
                <DetailRow label="URL">
                    <span className="break-all">{displayYouTubeChannelUrl(channel.url)}</span>
                </DetailRow>
                <DetailRow label="Added">{formatGermanDate(channel.createdAt.slice(0, 10))}</DetailRow>
                <DetailRow label="YouTube">
                    <span className="flex flex-wrap items-center gap-2">
                        {/* A real link (not a Button with an <a>), so it keeps the link role. */}
                        <a
                            href={channel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                            <ExternalLink aria-hidden="true" />
                            Open on YouTube
                        </a>
                        <CopyLinkButton url={channel.url} title={channel.name} />
                    </span>
                </DetailRow>
            </DetailCard>
        </div>
    );
}
