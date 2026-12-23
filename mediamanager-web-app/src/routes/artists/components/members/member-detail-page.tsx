import { CircleAlert, Sparkles, Tv, User } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useVideos } from "@/hooks/useVideos";
import { memberChannelsPath, memberDetailsPath, memberHighlightsPath } from "@/lib/slug";
import { artistSectionParents } from "../artist/artist-breadcrumb";
import { SectionCard } from "@/components/common/section-card";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { memberHighlightsOf } from "../highlights/highlight-with-video";
import { channelCountLabel, memberChannelsOf } from "./member-channels";
import { countMemberDetails } from "./member-counts";
import { useRouteMember } from "./use-route-member";

function highlightCountLabel(count: number): string {
    if (count === 1) {
        return "1 highlight";
    }
    return `${count} highlights`;
}

/**
 * "/artists/:artist/members/:member": cards like the artist page, one with the member's name and
 * picture that opens the details, one that opens the member's highlights,
 * and one for the channels the member runs.
 */
export function MemberDetailPage() {
    const { artist, member } = useRouteMember();
    // Undefined while loading, so the card never flashes a wrong 0.
    const { data: videos } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    let highlightMeta = "";
    if (videos) {
        highlightMeta = highlightCountLabel(memberHighlightsOf(videos, member.id).length);
    }

    // Most members run no channel, so the card only appears once it has content.
    const channelCount = memberChannelsOf(artist, member.id).length;

    return (
        <div className="space-y-3">
            <ArtistSectionHeader parents={artistSectionParents(artist.name, "members")} current={member.name} title={member.name} />
            {/* The same grid as the artist page, so the cards are as wide as the artist's. */}
            <ul aria-label={`${member.name} sections`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <SectionCard
                    // The link already says the name, so the picture is only decoration.
                    picture={(
                        <ProfilePicture
                            imageFile={member.imageFile}
                            name={member.name}
                            placeholderIcon={User}
                            focus={{ x: member.imageFocusX, y: member.imageFocusY }}
                            decorative
                            className="size-12"
                        />
                    )}
                    label={member.name}
                    meta={`${countMemberDetails(member)} details`}
                    to={memberDetailsPath(artist.name, member.name)}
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
            </ul>
        </div>
    );
}
