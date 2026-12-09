import { useState } from "react";
import { Link } from "react-router";
import type { MemberDto } from "@/api/artists";
import type { LinkDto } from "@/types/types";
import { Badge } from "@/components/ui/badge";
import { memberPath } from "@/lib/slug";

// Big groups (e.g. 24 members) would make every table row very tall,
// so only the first few names are shown until the user expands the list.
const VISIBLE_MEMBER_COUNT = 3;

type MemberBadgesProps = {
    link: LinkDto;
    artistMembers: MemberDto[];
};

type LinkMember = LinkDto["members"][number];

type MemberBadgeItem = {
    label: string;
    /** Member page URL. "All members" has none, because it is not one person. */
    to: string | null;
};

function memberLabel(member: LinkMember, linkArtistName: string | null) {
    // Collaboration guests get their group name, so it is clear where they belong.
    if (member.artistName && member.artistName !== linkArtistName) {
        return `${member.name} · ${member.artistName}`;
    }
    return member.name;
}

function memberItem(member: LinkMember, linkArtistName: string | null): MemberBadgeItem {
    // Guests link to the page in their own group, not in the group of the video.
    const artistName = member.artistName ?? linkArtistName;
    let to: string | null = null;
    if (artistName) {
        to = memberPath(artistName, member.name);
    }
    return { label: memberLabel(member, linkArtistName), to };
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

    let items = link.members.map((member) => memberItem(member, link.artistName));
    if (hasAllMembers) {
        // Everyone else (guests, former members) is still listed after the summary.
        const otherItems = link.members
            .filter((member) => !activeMemberIds.includes(member.id))
            .map((member) => memberItem(member, link.artistName));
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
