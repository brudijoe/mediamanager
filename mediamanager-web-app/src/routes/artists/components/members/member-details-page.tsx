import { useNavigate } from "react-router";
import { CircleAlert } from "lucide-react";
import { EditButton } from "@/components/common/edit-button";
import { EmptyState } from "@/components/common/empty-state";
import { useUpdateMember } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { memberDetailsPath, memberSearchPath, slugify } from "@/lib/slug";
import { memberParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { MemberFormDialog } from "../member/member-form-dialog";
import { VideoInsights } from "../videos/video-insights";
import { memberVideosOf } from "./member-counts";
import { MemberFactsCard } from "./member-facts-card";
import { useRouteMember } from "./use-route-member";

/**
 * "/artists/:artist/members/:member/details": the facts of a member with "Edit member",
 * their keywords and the rewatched videos. The member page shows the card with name and picture that leads here.
 */
export function MemberDetailsPage() {
    const { artist, member } = useRouteMember();
    const { data: videos = [], isPending } = useVideos();
    const updateMember = useUpdateMember();
    const navigate = useNavigate();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    // Members are never deleted (ADR 0003), so there is no trash icon.
    const editButton = (
        <MemberFormDialog
            member={member}
            isPending={updateMember.isPending}
            error={updateMember.error?.message}
            onSave={(input, onSuccess) => {
                updateMember.mutate(
                    { id: member.id, ...input },
                    {
                        onSuccess: () => {
                            onSuccess();
                            // The URL is built from the name, so a rename would otherwise lead to "Member not found".
                            if (slugify(input.name) !== slugify(member.name)) {
                                navigate(memberDetailsPath(artist.name, input.name), { replace: true });
                            }
                        },
                    },
                );
            }}
            trigger={<EditButton thing="member" />}
        />
    );

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={memberParents(artist.name, member.name)}
                current="Details"
                title={`${member.name} details`}
                action={editButton}
            />
            {/* One card below the other, like the artist's details. */}
            <MemberFactsCard member={member} />
            <VideoInsights
                name={member.name}
                artistName={artist.name}
                keywords={member.keywords}
                videos={memberVideosOf(videos, member.id)}
                isPending={isPending}
                searchPath={(keyword) => memberSearchPath(artist.name, member.name, keyword)}
            />
        </div>
    );
}
