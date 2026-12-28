import { User } from "lucide-react";
import type { MemberWithGroupsDto } from "@/api/artists";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { ProfilePicture } from "@/components/common/profile-picture";
import { Badge } from "@/components/ui/badge";
import { OtherGroups } from "./other-groups";

type MemberFactsCardProps = {
    member: MemberWithGroupsDto;
    videoCount: number;
    highlightCount: number;
};

/**
 * The facts about the person right of the picture: status, counts, aliases and other groups.
 * The breadcrumb already shows the name.
 */
export function MemberFactsCard({ member, videoCount, highlightCount }: MemberFactsCardProps) {
    let statusLabel = "Former";
    let statusVariant: "default" | "secondary" = "secondary";
    if (member.status === "active") {
        statusLabel = "Active";
        statusVariant = "default";
    }

    // Keep the rows in step with countMemberDetails, which the member's card shows.
    return (
        <FactsCard
            picture={(
                <ProfilePicture
                    imageFile={member.imageFile}
                    name={member.name}
                    placeholderIcon={User}
                    focus={{ x: member.imageFocusX, y: member.imageFocusY }}
                    className="size-20"
                />
            )}
        >
            <DetailRow label="Status">
                <Badge variant={statusVariant}>{statusLabel}</Badge>
            </DetailRow>
            <DetailRow label="Videos">{videoCount}</DetailRow>
            <DetailRow label="Highlights">{highlightCount}</DetailRow>
            {member.aliases.length > 0 && (
                // Plain text: badges look like links here, but an alias opens nothing.
                <DetailRow label="Aliases">{member.aliases.join(", ")}</DetailRow>
            )}
            {member.otherGroups.length > 0 && (
                <DetailRow label="Other groups">
                    <OtherGroups otherGroups={member.otherGroups} withVideos />
                </DetailRow>
            )}
        </FactsCard>
    );
}
