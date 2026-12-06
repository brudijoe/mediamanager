import { useState } from "react";
import type { MemberDto } from "@/api/artists";
import type { LinkDto } from "@/types/types";
import { Badge } from "@/components/ui/badge";

// Big groups (e.g. 24 members) would make every table row very tall,
// so only the first few names are shown until the user expands the list.
const VISIBLE_MEMBER_COUNT = 3;

type MemberBadgesProps = {
    link: LinkDto;
    artistMembers: MemberDto[];
};

function memberLabel(member: LinkDto["members"][number], linkArtistName: string | null) {
    // Collaboration guests get their group name, so it is clear where they belong.
    if (member.artistName && member.artistName !== linkArtistName) {
        return `${member.name} · ${member.artistName}`;
    }
    return member.name;
}

export function MemberBadges({ link, artistMembers }: MemberBadgesProps) {
    const [expanded, setExpanded] = useState(false);

    // Only active members count for "All members": former members have left
    // the group and would otherwise never let a video match.
    const activeMemberIds = artistMembers
        .filter((member) => member.status === "active")
        .map((member) => member.id);
    const videoMemberIds = link.members.map((member) => member.id);
    const hasAllMembers = activeMemberIds.length > 1
        && activeMemberIds.every((id) => videoMemberIds.includes(id));

    let labels = link.members.map((member) => memberLabel(member, link.artistName));
    if (hasAllMembers) {
        // Everyone else (guests, former members) is still listed after the summary.
        const otherLabels = link.members
            .filter((member) => !activeMemberIds.includes(member.id))
            .map((member) => memberLabel(member, link.artistName));
        labels = [`All members (${activeMemberIds.length})`, ...otherLabels];
    }

    if (labels.length === 0) {
        return <span>—</span>;
    }

    const hiddenCount = labels.length - VISIBLE_MEMBER_COUNT;
    let visibleLabels = labels;
    if (!expanded && hiddenCount > 0) {
        visibleLabels = labels.slice(0, VISIBLE_MEMBER_COUNT);
    }

    return (
        <div className="flex min-w-0 flex-wrap gap-1">
            {visibleLabels.map((label) => (
                <Badge key={label} variant="outline" className="max-w-full truncate">
                    {label}
                </Badge>
            ))}
            {hiddenCount > 0 && (
                <Badge
                    variant="secondary"
                    className="cursor-pointer hover:bg-secondary/80"
                    render={
                        <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={expanded
                                ? "Show fewer members"
                                : `Show ${hiddenCount} more members`}
                            onClick={() => setExpanded(!expanded)}
                        />
                    }
                >
                    {expanded ? "Show less" : `+${hiddenCount}`}
                </Badge>
            )}
        </div>
    );
}
