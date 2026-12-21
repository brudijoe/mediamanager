import type { VideoDto } from "@/types/types";
import { getVideoKeywords } from "@/lib/video-keywords";

/** Members, keywords and descriptions of a video as one lowercase text to search in. */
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
    if (video.description) {
        parts.push(video.description);
    }
    for (const highlight of video.highlights ?? []) {
        if (highlight.description) {
            parts.push(highlight.description);
        }
    }
    return parts.join(" ").toLowerCase();
}

/**
 * The words of a search, lowercase. Everything that is not a letter or digit separates words,
 * so a copied highlight title ("ChaeWon, HaYeon · bickering, funny") searches for its names
 * and keywords instead of "chaewon," with the comma.
 */
export function getSearchWords(query: string): string[] {
    return query
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word !== "");
}

/**
 * True if every word of the query appears in the video's members, keywords or descriptions
 * (the video's own and those of its highlights).
 * Example: "nana dance" finds videos with Nana and the keyword "dance".
 */
export function matchesVideoSearch(video: VideoDto, query: string): boolean {
    const words = getSearchWords(query);
    if (words.length === 0) {
        return true;
    }
    const searchText = getSearchText(video);
    return words.every((word) => searchText.includes(word));
}
