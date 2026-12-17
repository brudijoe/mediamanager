import type { MemberWithGroupsDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";

export type MemberCounts = {
    videoCount: number;
    highlightCount: number;
};

/**
 * Counts the videos and highlights of one member.
 * Used by the member list and the member page, so both show the same numbers.
 */
export function countMemberVideosAndHighlights(videos: VideoDto[], memberId: number): MemberCounts {
    let videoCount = 0;
    let highlightCount = 0;

    videos.forEach((video) => {
        const highlights = video.highlights ?? [];
        const memberHighlights = highlights.filter((highlight) =>
            highlight.members.some((m) => m.id === memberId)
        );
        highlightCount += memberHighlights.length;

        // A member counts as "in" a video when they are tagged on the video or on one of its highlights.
        const taggedOnVideo = video.members.some((m) => m.id === memberId);
        if (taggedOnVideo || memberHighlights.length > 0) {
            videoCount += 1;
        }
    });

    return { videoCount, highlightCount };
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
