import { Link, useNavigate } from "react-router";
import { Pencil } from "lucide-react";
import type { ArtistWithMembersDto, MemberWithGroupsDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { useUpdateMember } from "@/hooks/useArtists";
import { artistPath, memberPath, slugify } from "@/lib/slug";
import { MemberFormDialog } from "../member/member-form-dialog";
import { OtherGroups } from "./other-groups";

type MemberHeaderProps = {
    artist: ArtistWithMembersDto;
    member: MemberWithGroupsDto;
    videoCount: number;
    highlightCount: number;
};

/** Title row of the member page: name, artist, status, counts, aliases and "Edit member". */
export function MemberHeader({ artist, member, videoCount, highlightCount }: MemberHeaderProps) {
    const updateMember = useUpdateMember();
    const navigate = useNavigate();

    let statusLabel = "Former";
    let statusVariant: "default" | "secondary" = "secondary";
    if (member.status === "active") {
        statusLabel = "Active";
        statusVariant = "default";
    }

    return (
        <div className="space-y-3">
            <PageHeader
                title={member.name}
                description={
                    <span className="flex flex-wrap items-center gap-2">
                        <Link to={artistPath(artist.name, "members")} className="hover:text-foreground hover:underline">
                            {artist.name}
                        </Link>
                        <Badge variant={statusVariant}>{statusLabel}</Badge>
                    </span>
                }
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

            <p className="text-sm text-muted-foreground">
                Total videos: {videoCount} · Total highlights: {highlightCount}
            </p>

            <OtherGroups otherGroups={member.otherGroups} withVideos />

            {member.aliases.length > 0 && (
                <ul aria-label="Aliases" className="flex flex-wrap gap-1">
                    {member.aliases.map((alias) => (
                        <li key={alias}>
                            <Badge variant="outline">{alias}</Badge>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
