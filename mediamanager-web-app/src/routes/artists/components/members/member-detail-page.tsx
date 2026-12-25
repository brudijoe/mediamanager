import { CircleAlert, Sparkles, Tv, User, Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useVideos } from "@/hooks/useVideos";
import { countLabel } from "@/lib/count-label";
import { memberChannelsPath, memberDetailsPath, memberHighlightsPath, memberVideosPath } from "@/lib/slug";
import { artistSectionParents } from "../artist/artist-breadcrumb";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { channelCountLabel, memberChannelsOf } from "./member-channels";
import { countMemberDetails, countMemberVideosAndHighlights } from "./member-counts";
import { useRouteMember } from "./use-route-member";

/**
 * "/artists/:artist/members/:member": cards like the artist page, one with the member's name and
 * picture that opens the details, one each for the member's videos and
 * highlights, and one for the channels the member runs.
 */
export function MemberDetailPage() {
    const { artist, member } = useRouteMember();
    // Undefined while loading, so the card never flashes a wrong 0.
    const { data: videos } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    let videoMeta = "";
    let highlightMeta = "";
    if (videos) {
        const { videoCount, highlightCount } = countMemberVideosAndHighlights(videos, member.id);
        videoMeta = countLabel(videoCount, "video", "videos");
        highlightMeta = countLabel(highlightCount, "highlight", "highlights");
    }

    // Most members run no channel, so the card only appears once it has content.
    const channelCount = memberChannelsOf(artist, member.id).length;

    return (
        <div className="space-y-3">
            <ArtistSectionHeader parents={artistSectionParents(artist.name, "members")} current={member.name} title={member.name} />
            {/* The same grid as the artist page, so the cards are as wide as the artist's. */}
            <SectionCardGrid label={`${member.name} sections`}>
                <SectionCard
                    // The link already says the name, so the picture is only decoration.
                    picture={(
                        <ProfilePicture
                            imageFile={member.imageFile}
                            name={member.name}
                            placeholderIcon={User}
                            focus={{ x: member.imageFocusX, y: member.imageFocusY }}
                            decorative
                            className="size-16"
                        />
                    )}
                    label={member.name}
                    meta={`${countMemberDetails(member)} details`}
                    to={memberDetailsPath(artist.name, member.name)}
                />
                <SectionCard
                    icon={Video}
                    color="videos"
                    label="Videos"
                    meta={videoMeta}
                    to={memberVideosPath(artist.name, member.name)}
                />
                <SectionCard
                    icon={Sparkles}
                    color="highlights"
                    label="Highlights"
                    meta={highlightMeta}
                    to={memberHighlightsPath(artist.name, member.name)}
                />
                {channelCount > 0 && (
                    <SectionCard
                        icon={Tv}
                        color="channels"
                        label="Channels"
                        meta={channelCountLabel(channelCount)}
                        to={memberChannelsPath(artist.name, member.name)}
                    />
                )}
            </SectionCardGrid>
        </div>
    );
}
