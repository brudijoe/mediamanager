import type { VideoDto } from "@/types/types";
import { getVideoKeywords } from "@/lib/video-keywords";

/** Member names and keywords of a video as one lowercase text to search in. */
function getSearchText(video: VideoDto): string {
    const parts: string[] = [];
    for (const member of video.members) {
        parts.push(member.name);
        // Guest members from another artist can be found by that artist's name too.
        if (member.artistName && member.artistName !== video.artistName) {
            parts.push(member.artistName);
        }
    }
    parts.push(...getVideoKeywords(video));
    return parts.join(" ").toLowerCase();
}

/**
 * True if every word of the query appears in the video's members or keywords.
 * Example: "nana dance" finds videos with Nana and the keyword "dance".
 */
export function matchesVideoSearch(video: VideoDto, query: string): boolean {
    const words = query.toLowerCase().split(/\s+/).filter((word) => word !== "");
    if (words.length === 0) {
        return true;
    }
    const searchText = getSearchText(video);
    return words.every((word) => searchText.includes(word));
}
