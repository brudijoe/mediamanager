import type { ReactNode } from "react";
import type { MemberWithGroupsDto } from "@/api/artists";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { Badge } from "@/components/ui/badge";
import { OtherGroups } from "./other-groups";

type MemberFactsCardProps = {
    member: MemberWithGroupsDto;
    videoCount: number;
    highlightCount: number;
    /** Pencil at the bottom right of the card. Members are never deleted, so there is no trash icon. */
    editButton: ReactNode;
};

/**
 * The facts about the person: status, counts, aliases and other groups. Name and picture are
 * on the member page's card that leads here, so this card does not repeat them.
 */
export function MemberFactsCard({ member, videoCount, highlightCount, editButton }: MemberFactsCardProps) {
    let statusLabel = "Former";
    let statusVariant: "default" | "secondary" = "secondary";
    if (member.status === "active") {
        statusLabel = "Active";
        statusVariant = "default";
    }

    // Keep the rows in step with countMemberDetails, which the member's card shows.
    return (
        <FactsCard actions={editButton}>
            <DetailRow label="Status">
                <Badge variant={statusVariant}>{statusLabel}</Badge>
            </DetailRow>
            <DetailRow label="Videos">{videoCount}</DetailRow>
            <DetailRow label="Highlights">{highlightCount}</DetailRow>
            {member.aliases.length > 0 && (
                <DetailRow label="Aliases">
                    <ul aria-label="Aliases" className="flex flex-wrap gap-1">
                        {member.aliases.map((alias) => (
                            <li key={alias}>
                                <Badge variant="outline">{alias}</Badge>
                            </li>
                        ))}
                    </ul>
                </DetailRow>
            )}
            {member.otherGroups.length > 0 && (
                <DetailRow label="Other groups">
                    <OtherGroups otherGroups={member.otherGroups} withVideos />
                </DetailRow>
            )}
        </FactsCard>
    );
}
