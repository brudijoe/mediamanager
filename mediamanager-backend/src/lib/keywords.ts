// The keywords the app started with. They are only used to fill an empty
// keywords table once; after that the keywords are managed in the app.
export const DEFAULT_KEYWORDS = [
    'funny',
    'flirting',
    'cute',
    'kissing',
    'sexy',
    'sad',
    'crying',
    'cool',
    'dramatic',
    'teasing',
    'mocking',
];

export const MAX_KEYWORD_LENGTH = 40;

/**
 * Cleans up a keyword typed by the user: trimmed, lowercase, single spaces.
 * Returns null when nothing usable is left.
 * Lowercase keeps "Funny" and "funny" from becoming two keywords.
 */
export function normalizeKeywordName(value: unknown): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const name = value.trim().replace(/\s+/g, ' ').toLowerCase();
    if (name.length === 0 || name.length > MAX_KEYWORD_LENGTH) {
        return null;
    }
    return name;
}

export type KeywordUsage = {
    videoCount: number;
    highlightCount: number;
};

/**
 * Counts how often each keyword is used.
 * A video counts when the keyword is on the video or on one of its highlights,
 * the same rule the keyword page uses.
 */
export function countKeywordUsage(
    keywordNames: string[],
    links: { id: number; keywords: string[] }[],
    highlights: { linkId: number; keywords: string[] }[],
): Map<string, KeywordUsage> {
    const linkIdsByKeyword = new Map<string, Set<number>>();
    const usage = new Map<string, KeywordUsage>();
    keywordNames.forEach((name) => {
        linkIdsByKeyword.set(name, new Set());
        usage.set(name, { videoCount: 0, highlightCount: 0 });
    });

    links.forEach((link) => {
        link.keywords.forEach((name) => linkIdsByKeyword.get(name)?.add(link.id));
    });
    highlights.forEach((highlight) => {
        highlight.keywords.forEach((name) => {
            const keywordUsage = usage.get(name);
            if (keywordUsage) {
                keywordUsage.highlightCount += 1;
            }
            linkIdsByKeyword.get(name)?.add(highlight.linkId);
        });
    });

    linkIdsByKeyword.forEach((linkIds, name) => {
        usage.get(name)!.videoCount = linkIds.size;
    });
    return usage;
}

/** Returns the requested keywords that are not in the list of existing ones. */
export function findUnknownKeywords(requested: string[], existing: string[]): string[] {
    return requested.filter((name) => !existing.includes(name));
}
