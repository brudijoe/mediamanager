import type { LinkDto } from "@/types/types";
import { memberPath } from "@/lib/slug";

export type LinkMember = LinkDto["members"][number];

export type MemberBadgeItem = {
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

export function memberItem(member: LinkMember, linkArtistName: string | null): MemberBadgeItem {
    // Guests link to the page in their own group, not in the group of the video.
    const artistName = member.artistName ?? linkArtistName;
    let to: string | null = null;
    if (artistName) {
        to = memberPath(artistName, member.name);
    }
    return { label: memberLabel(member, linkArtistName), to };
}
