/**
 * Turn a name into a readable URL segment.
 * Example: "tripleS" -> "triples", "Chae Won" -> "chae-won", "Beyoncé" -> "beyonce"
 *
 * Letters of every script are kept, so non-Latin names (e.g. Korean)
 * still get a usable slug instead of an empty string.
 */
export function slugify(text: string): string {
    return text
        .normalize("NFKD") // split "é" into "e" + accent mark
        .replace(/\p{M}/gu, "") // drop the accent marks
        .normalize("NFC") // join Hangul and other split characters again
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-") // everything else becomes a dash
        .replace(/^-+|-+$/g, "");
}

/** Tabs of the artist page. The selected one is kept in the URL (?tab=music). */
export const artistTabs = ["videos", "music", "youtube", "members", "related"] as const;
export type ArtistTab = (typeof artistTabs)[number];

/**
 * URL of an artist's detail page, e.g. "/artists/triples".
 * With a tab, e.g. "/artists/triples?tab=music", so links back from an album open the right tab.
 */
export function artistPath(artistName: string, tab?: ArtistTab): string {
    const path = `/artists/${encodeURIComponent(slugify(artistName))}`;
    // "videos" is the default tab, so it needs no parameter.
    if (tab && tab !== "videos") {
        return `${path}?tab=${tab}`;
    }
    return path;
}

/** URL of a member's detail page, e.g. "/artists/triples/members/chae-won". */
export function memberPath(artistName: string, memberName: string): string {
    return `${artistPath(artistName)}/members/${encodeURIComponent(slugify(memberName))}`;
}

/** URL of an album page, e.g. "/artists/triples/music/2026/12". */
export function albumPath(artistName: string, releaseYear: number, albumId: number): string {
    return `${artistPath(artistName)}/music/${releaseYear}/${albumId}`;
}

/** URL of a keyword page, e.g. "/artists/triples/keywords/funny". */
export function keywordPath(artistName: string, keyword: string): string {
    return `${artistPath(artistName)}/keywords/${encodeURIComponent(keyword)}`;
}
