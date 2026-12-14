import { useState } from "react";
import { Link } from "react-router";
import type { MemberDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";
import { Badge } from "@/components/ui/badge";
import { memberItem } from "./member-item";

// Big groups (e.g. 24 members) would make every table row very tall,
// so only the first few names are shown until the user expands the list.
const VISIBLE_MEMBER_COUNT = 3;

type MemberBadgesProps = {
    video: VideoDto;
    artistMembers: MemberDto[];
};


export function MemberBadges({ video, artistMembers }: MemberBadgesProps) {
    const [expanded, setExpanded] = useState(false);

    // Only active members count for "All members": former members have left
    // the group and would otherwise never let a video match.
    const activeMemberIds = artistMembers
        .filter((member) => member.status === "active")
        .map((member) => member.id);
    const videoMemberIds = video.members.map((member) => member.id);
    const hasAllMembers = activeMemberIds.length > 1
        && activeMemberIds.every((id) => videoMemberIds.includes(id));

    let items = video.members.map((member) => memberItem(member, video.artistName));
    if (hasAllMembers) {
        // Everyone else (guests, former members) is still listed after the summary.
        const otherItems = video.members
            .filter((member) => !activeMemberIds.includes(member.id))
            .map((member) => memberItem(member, video.artistName));
        items = [{ label: `All members (${activeMemberIds.length})`, to: null }, ...otherItems];
    }

    if (items.length === 0) {
        return <span>—</span>;
    }

    const hiddenCount = items.length - VISIBLE_MEMBER_COUNT;
    let visibleItems = items;
    if (!expanded && hiddenCount > 0) {
        visibleItems = items.slice(0, VISIBLE_MEMBER_COUNT);
    }

    return (
        <div className="flex min-w-0 flex-wrap gap-1">
            {visibleItems.map((item) => {
                if (item.to === null) {
                    return (
                        <Badge key={item.label} variant="outline" className="max-w-full truncate">
                            {item.label}
                        </Badge>
                    );
                }
                return (
                    <Badge
                        key={item.label}
                        variant="outline"
                        className="max-w-full truncate"
                        render={<Link to={item.to} />}
                    >
                        {item.label}
                    </Badge>
                );
            })}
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
