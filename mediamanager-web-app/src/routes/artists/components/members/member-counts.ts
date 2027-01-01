import type { MemberWithGroupsDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";
import { memberHighlightsOf } from "../highlights/highlight-with-video";

/**
 * The videos a member is in, whatever their status and artist: tagged on the video or on one of
 * its highlights. Only for lists of these videos: their number comes from the backend, by the same rule (ADR 0055).
 */
export function memberVideosOf(videos: VideoDto[], memberId: number): VideoDto[] {
    return videos.filter((video) => {
        const taggedOnVideo = video.members.some((member) => member.id === memberId);
        return taggedOnVideo || memberHighlightsOf([video], memberId).length > 0;
    });
}

/**
 * How many facts the member's details page shows: status, videos and highlights, plus aliases
 * and other groups when the member has some. The member's card names the count.
 */
export function countMemberDetails(member: MemberWithGroupsDto): number {
    let count = 3;
    if (member.aliases.length > 0) {
        count += 1;
    }
    if (member.otherGroups.length > 0) {
        count += 1;
    }
    return count;
}
