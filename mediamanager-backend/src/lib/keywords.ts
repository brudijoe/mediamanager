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
 * Where a keyword is offered (ADR 0036): on videos and highlights with an artist, as the
 * topic of an Entertainment video, or on highlights of Entertainment videos.
 */
export const KEYWORD_GROUPS = ['artists', 'topics', 'entertainment-highlights'] as const;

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
    videos: { id: number; keywords: string[] }[],
    highlights: { videoId: number; keywords: string[] }[],
): Map<string, KeywordUsage> {
    const videoIdsByKeyword = new Map<string, Set<number>>();
    const usage = new Map<string, KeywordUsage>();
    keywordNames.forEach((name) => {
        videoIdsByKeyword.set(name, new Set());
        usage.set(name, { videoCount: 0, highlightCount: 0 });
    });

    videos.forEach((video) => {
        video.keywords.forEach((name) => videoIdsByKeyword.get(name)?.add(video.id));
    });
    highlights.forEach((highlight) => {
        highlight.keywords.forEach((name) => {
            const keywordUsage = usage.get(name);
            if (keywordUsage) {
                keywordUsage.highlightCount += 1;
            }
            videoIdsByKeyword.get(name)?.add(highlight.videoId);
        });
    });

    videoIdsByKeyword.forEach((videoIds, name) => {
        usage.get(name)!.videoCount = videoIds.size;
    });
    return usage;
}

/** Returns the requested keywords that are not in the list of existing ones. */
export function findUnknownKeywords(requested: string[], existing: string[]): string[] {
    return requested.filter((name) => !existing.includes(name));
}
