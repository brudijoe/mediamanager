import type { VideoDto } from "@/types/types";
import { memberPath } from "@/lib/slug";

export type VideoMember = VideoDto["members"][number];

export type MemberBadgeItem = {
    label: string;
    /** Member page URL. "All members" has none, because it is not one person. */
    to: string | null;
};

function memberLabel(member: VideoMember, videoArtistName: string | null) {
    // Collaboration guests get their group name, so it is clear where they belong.
    if (member.artistName && member.artistName !== videoArtistName) {
        return `${member.name} · ${member.artistName}`;
    }
    return member.name;
}

export function memberItem(member: VideoMember, videoArtistName: string | null): MemberBadgeItem {
    // Guests link to the page in their own group, not in the group of the video.
    const artistName = member.artistName ?? videoArtistName;
    let to: string | null = null;
    if (artistName) {
        to = memberPath(artistName, member.name);
    }
    return { label: memberLabel(member, videoArtistName), to };
}
