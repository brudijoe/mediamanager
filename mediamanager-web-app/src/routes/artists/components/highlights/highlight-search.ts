import { getSearchWords } from "../videos/video-search";
import { highlightTitle } from "../videos/highlight-label";
import { videoName } from "../videos/video-name";
import type { HighlightWithVideo } from "./highlight-with-video";

/** The highlight's title, members, keywords and its video's name as one lowercase text to search in. */
function getSearchText({ highlight, video }: HighlightWithVideo): string {
    const parts = [highlightTitle(highlight), videoName(video), ...highlight.keywords];
    for (const member of highlight.members) {
        parts.push(member.name);
        // Guest members from another artist can be found by that artist's name too.
        if (member.artistName && member.artistName !== video.artistName) {
            parts.push(member.artistName);
        }
    }
    return parts.join(" ").toLowerCase();
}

/**
 * True if every word of the query appears in the highlight or the name of its video.
 * Example: "chaewon bickering", or a copied title like "ChaeWon, HaYeon · bickering, funny".
 */
export function matchesHighlightSearch(item: HighlightWithVideo, query: string): boolean {
    const words = getSearchWords(query);
    if (words.length === 0) {
        return true;
    }
    const searchText = getSearchText(item);
    return words.every((word) => searchText.includes(word));
}
