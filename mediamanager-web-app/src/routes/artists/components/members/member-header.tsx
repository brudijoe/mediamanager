import { useNavigate } from "react-router";
import type { ArtistWithMembersDto, MemberWithGroupsDto } from "@/api/artists";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { useUpdateMember } from "@/hooks/useArtists";
import { artistPath, memberPath, slugify } from "@/lib/slug";
import { artistBreadcrumbParents } from "../artist/artist-breadcrumb";
import { MemberFormDialog } from "../member/member-form-dialog";
import { MemberProfile } from "./member-profile";

type MemberHeaderProps = {
    artist: ArtistWithMembersDto;
    member: MemberWithGroupsDto;
    videoCount: number;
    highlightCount: number;
};

/** Top of the member page: breadcrumb, then the profile card with name and "Edit member". */
export function MemberHeader({ artist, member, videoCount, highlightCount }: MemberHeaderProps) {
    const updateMember = useUpdateMember();
    const navigate = useNavigate();

    // A fragment, so the page's space-y-6 spaces these rows like the album page.
    return (
        <>
            <DetailBreadcrumb
                // "Members" leads back to the tab the member was opened from.
                parents={[...artistBreadcrumbParents(artist.name), { label: "Members", to: artistPath(artist.name, "members") }]}
                current={member.name}
            />

            <MemberProfile
                member={member}
                videoCount={videoCount}
                highlightCount={highlightCount}
                editButton={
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
                                            navigate(memberPath(artist.name, input.name), { replace: true });
                                        }
                                    },
                                },
                            );
                        }}
                        trigger={<EditIconButton thing="member" />}
                    />
                }
            />
        </>
    );
}
