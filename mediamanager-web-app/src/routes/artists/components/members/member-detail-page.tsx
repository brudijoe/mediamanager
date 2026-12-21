import { CircleAlert, Sparkles, User } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useVideos } from "@/hooks/useVideos";
import { memberDetailsPath } from "@/lib/slug";
import { artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionCard } from "../artist/artist-section-card";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import type { HighlightWithVideo } from "../highlights/highlight-with-video";
import { HighlightsByYear } from "../videos/highlights-by-year";
import { countMemberDetails } from "./member-counts";
import { useRouteMember } from "./use-route-member";

/**
 * "/artists/:artist/members/:member": a card with the member's name and picture that opens the
 * details, like the artist page, and the member's highlights across all videos.
 */
export function MemberDetailPage() {
    const { artist, member } = useRouteMember();
    const { data: videos = [] } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    // Find all highlights featuring this member
    const memberHighlights: HighlightWithVideo[] = [];
    videos.forEach((video) => {
        const highlights = video.highlights || [];
        highlights.forEach((highlight) => {
            if (highlight.members.some((m) => m.id === member.id)) {
                memberHighlights.push({ highlight, video });
            }
        });
    });

    return (
        <div className="space-y-3">
            <ArtistSectionHeader parents={artistSectionParents(artist.name, "members")} current={member.name} title={member.name} />
            {/* The same grid as the artist page, so the card is as wide as the artist's. */}
            <ul aria-label={`${member.name} sections`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <ArtistSectionCard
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
            </ul>
            {memberHighlights.length > 0 ? (
                <HighlightsByYear items={memberHighlights} />
            ) : (
                <EmptyState icon={Sparkles} color="highlights" title="No highlights featuring this member yet" />
            )}
        </div>
    );
}
