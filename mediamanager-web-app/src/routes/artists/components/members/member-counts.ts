import type { MemberWithGroupsDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";
import { memberHighlightsOf } from "../highlights/highlight-with-video";

export type MemberCounts = {
    videoCount: number;
    highlightCount: number;
};

/**
 * The videos a member is in, whatever their status and artist: tagged on the video or on one of
 * its highlights. The counts and the member's videos page use it, so both show the same videos.
 */
export function memberVideosOf(videos: VideoDto[], memberId: number): VideoDto[] {
    return videos.filter((video) => {
        const taggedOnVideo = video.members.some((member) => member.id === memberId);
        return taggedOnVideo || memberHighlightsOf([video], memberId).length > 0;
    });
}

/**
 * Counts the videos and highlights of one member.
 * Used by the member list and the member page, so both show the same numbers.
 */
export function countMemberVideosAndHighlights(videos: VideoDto[], memberId: number): MemberCounts {
    return {
        videoCount: memberVideosOf(videos, memberId).length,
        highlightCount: memberHighlightsOf(videos, memberId).length,
    };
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
