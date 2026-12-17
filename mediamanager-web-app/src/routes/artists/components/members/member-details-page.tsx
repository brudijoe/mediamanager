import { useNavigate } from "react-router";
import { CircleAlert, Construction } from "lucide-react";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { EmptyState } from "@/components/common/empty-state";
import { ProfileLayout } from "@/components/layout/profile-layout";
import { useUpdateMember } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { memberDetailsPath, memberPath, slugify } from "@/lib/slug";
import { artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { MemberFormDialog } from "../member/member-form-dialog";
import { countMemberVideosAndHighlights } from "./member-counts";
import { MemberFactsCard } from "./member-facts-card";
import { useRouteMember } from "./use-route-member";

/**
 * "/artists/:artist/members/:member/details": the facts of a member, with "Edit member" at the
 * bottom right. The member page shows the card with name and picture that leads here.
 */
export function MemberDetailsPage() {
    const { artist, member } = useRouteMember();
    const { data: videos = [] } = useVideos();
    const updateMember = useUpdateMember();
    const navigate = useNavigate();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    const { videoCount, highlightCount } = countMemberVideosAndHighlights(videos, member.id);

    const editButton = (
        <MemberFormDialog
            artistId={artist.id}
            member={member}
            isPending={updateMember.isPending}
            error={updateMember.error?.message}
            onSave={(_artistId, input, onSuccess) => {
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
            trigger={<EditIconButton thing="member" />}
        />
    );

    return (
        <div className="space-y-6">
            <ArtistSectionHeader
                parents={[...artistSectionParents(artist.name, "members"), { label: member.name, to: memberPath(artist.name, member.name) }]}
                current="Details"
                title={`${member.name} details`}
            />
            {/* The 320px profile column, like the artist's details; the space right of it is still a placeholder. */}
            <ProfileLayout
                profile={<MemberFactsCard member={member} videoCount={videoCount} highlightCount={highlightCount} editButton={editButton} />}
            >
                <EmptyState icon={Construction} title="Under construction" />
            </ProfileLayout>
        </div>
    );
}
