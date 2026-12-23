import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, ExternalLink, Tv } from "lucide-react";
import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DetailCard, DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { useUpdateYouTubeChannel } from "@/hooks/useArtists";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath } from "@/lib/slug";
import { displayYouTubeChannelUrl } from "@/lib/youtube-channel-url";
import { youtubeChannelTypeLabel } from "@/lib/youtube-channel-type";
import { artistSectionParents } from "../artist/artist-breadcrumb";
import { MemberBadges } from "../videos/member-badges";
import { YouTubeChannelFormDialog } from "./channel-form-dialog";
import { DeleteChannelButton } from "./delete-channel-button";

/**
 * One YouTube channel of an artist: picture, link, who runs it and "Edit channel".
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
    const channelsPage = artistPath(artist.name, "channels");
    const channelMembers = artist.members
        .filter((member) => channel.memberIds.includes(member.id))
        .map((member) => ({ id: member.id, name: member.name, artistName: artist.name }));

    return (
        <div className="space-y-3">
            <DetailBreadcrumb
                parents={artistSectionParents(artist.name, "channels")}
                current={channel.name}
            />

            <DetailCard
                title={channel.name}
                actions={(
                    <>
                        <YouTubeChannelFormDialog
                            artistId={artist.id}
                            channel={channel}
                            isPending={update.isPending}
                            error={update.error}
                            onSave={(_, input, onSuccess) => update.mutate({ id: channel.id, ...input }, { onSuccess })}
                        />
                        <DeleteChannelButton
                            channel={channel}
                            onDeleted={() => navigate(channelsPage, { replace: true })}
                        />
                    </>
                )}
                media={<ProfilePicture imageFile={channel.imageFile} name={channel.name} placeholderIcon={Tv} className="size-32" />}
            >
                <DetailRow label="Type">{youtubeChannelTypeLabel(channel.type)}</DetailRow>
                {channel.type === "member" && (
                    <DetailRow label="Members">
                        <MemberBadges members={channelMembers} artistName={artist.name} artistMembers={artist.members} />
                    </DetailRow>
                )}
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
