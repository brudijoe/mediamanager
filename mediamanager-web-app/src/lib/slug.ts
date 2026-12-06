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

/** URL of an artist's detail page, e.g. "/artists/triples". */
export function artistPath(artistName: string): string {
    return `/artists/${encodeURIComponent(slugify(artistName))}`;
}

/** URL of a member's detail page, e.g. "/artists/triples/members/chae-won". */
export function memberPath(artistName: string, memberName: string): string {
    return `${artistPath(artistName)}/members/${encodeURIComponent(slugify(memberName))}`;
}

/** URL of an album page, e.g. "/artists/triples/music/2026/12". */
export function albumPath(artistName: string, releaseYear: number, albumId: number): string {
    return `${artistPath(artistName)}/music/${releaseYear}/${albumId}`;
}
