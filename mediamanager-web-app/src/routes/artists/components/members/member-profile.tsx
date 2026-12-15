import type { MemberWithGroupsDto } from "@/api/artists";
import { DetailCard, DetailRow } from "@/components/common/detail-card";
import { Badge } from "@/components/ui/badge";
import { OtherGroups } from "./other-groups";

type MemberProfileProps = {
    member: MemberWithGroupsDto;
    videoCount: number;
    highlightCount: number;
};

/** Everything about the person in one card: status, counts, aliases and other groups. */
export function MemberProfile({ member, videoCount, highlightCount }: MemberProfileProps) {
    let statusLabel = "Former";
    let statusVariant: "default" | "secondary" = "secondary";
    if (member.status === "active") {
        statusLabel = "Active";
        statusVariant = "default";
    }

    return (
        <DetailCard>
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
        </DetailCard>
    );
}
