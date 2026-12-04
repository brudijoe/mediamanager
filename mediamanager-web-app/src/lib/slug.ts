/**
 * Generate a URL-safe slug from a string.
 * Example: "tripleS" -> "triples"
 */
export function generateSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
}

/**
 * Generate artist slug from artist name
 */
export function getArtistSlug(artistName: string): string {
    return generateSlug(artistName);
}
