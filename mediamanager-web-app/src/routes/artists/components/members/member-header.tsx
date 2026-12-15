import { useNavigate } from "react-router";
import { Pencil } from "lucide-react";
import type { ArtistWithMembersDto, MemberWithGroupsDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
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

/** Top of the member page: breadcrumb with "Edit member", name, and the profile card. */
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
                action={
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
                        trigger={
                            <Button size="sm">
                                <Pencil aria-hidden="true" />
                                Edit member
                            </Button>
                        }
                    />
                }
            />

            <PageHeader title={member.name} />

            <MemberProfile member={member} videoCount={videoCount} highlightCount={highlightCount} />
        </>
    );
}
