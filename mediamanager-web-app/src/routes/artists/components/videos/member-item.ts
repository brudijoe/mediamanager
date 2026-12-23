import type { VideoDto } from "@/types/types";
import { memberPath } from "@/lib/slug";

export type VideoMember = VideoDto["members"][number];

/** What a badge needs to know about a member of a video or a channel. */
export type BadgeMember = Pick<VideoMember, "id" | "name" | "artistName">;

export type MemberBadgeItem = {
    label: string;
    /** Member page URL. "All members" has none, because it is not one person. */
    to: string | null;
};

function memberLabel(member: BadgeMember, ownArtistName: string | null) {
    // Collaboration guests get their group name, so it is clear where they belong.
    if (member.artistName && member.artistName !== ownArtistName) {
        return `${member.name} · ${member.artistName}`;
    }
    return member.name;
}

export function memberItem(member: BadgeMember, ownArtistName: string | null): MemberBadgeItem {
    // Guests link to the page in their own group, not in the group of the video or channel.
    const artistName = member.artistName ?? ownArtistName;
    let to: string | null = null;
    if (artistName) {
        to = memberPath(artistName, member.name);
    }
    return { label: memberLabel(member, ownArtistName), to };
}
