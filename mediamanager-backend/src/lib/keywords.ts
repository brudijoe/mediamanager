import { keywordRating } from './average-rating.js';
import { isSeen } from './seen-videos.js';
import type { TaggedVideo } from './tagged-videos.js';

// Fills an empty keywords table once; after that the keywords are managed in the app.
// Only one neutral word, because everyone tags their videos differently.
export const DEFAULT_KEYWORDS = ['funny'];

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

export type KeywordGroup = (typeof KEYWORD_GROUPS)[number];

/** What uses a keyword as one of its kinds. A video is listed for its highlights, too. */
export type KeywordGroupUsage = {
    group: KeywordGroup;
    videoIds: number[];
    highlightIds: number[];
    /** The average of the seen videos; null when too few are rated. */
    rating: number | null;
};

export type KeywordUsage = {
    /** Every use of the word, whatever kind it is used as. */
    videoCount: number;
    highlightCount: number;
    usage: KeywordGroupUsage[];
};

/** The groups whose keywords a video or one of its highlights is offered (ADR 0036). */
function offeredGroups(item: 'video' | 'highlight', video: TaggedVideo): KeywordGroup[] {
    const groups: KeywordGroup[] = [];
    if (video.inEntertainment && item === 'video') {
        groups.push('topics');
    }
    if (video.inEntertainment && item === 'highlight') {
        groups.push('entertainment-highlights');
    }
    // The keywords are about people. A video that belongs to nothing yet gets them, too.
    if (video.artistId !== null || !video.inEntertainment) {
        groups.push('artists');
    }
    return groups;
}

/**
 * The groups a use of the keyword counts for. An item that is offered none of the keyword's groups
 * (its video moved to Entertainment later) counts for all, so it is never overlooked before deleting.
 */
function countingGroups(keywordGroups: KeywordGroup[], offered: KeywordGroup[]): KeywordGroup[] {
    const shared = keywordGroups.filter((group) => offered.includes(group));
    if (shared.length > 0) {
        return shared;
    }
    return keywordGroups;
}

/** Finds what uses a keyword, in total and for each of its groups (ADR 0047). */
export function findKeywordUsage(keyword: { name: string; groups: KeywordGroup[] }, videos: TaggedVideo[]): KeywordUsage {
    const usage = keyword.groups.map((group) => ({ group, videos: new Set<TaggedVideo>(), highlightIds: [] as number[] }));
    let videoCount = 0;
    let highlightCount = 0;

    for (const video of videos) {
        const isOnVideo = video.keywords.includes(keyword.name);
        const highlights = video.highlights.filter((highlight) => highlight.keywords.includes(keyword.name));
        if (!isOnVideo && highlights.length === 0) {
            continue;
        }
        videoCount += 1;
        highlightCount += highlights.length;

        const videoGroups = countingGroups(keyword.groups, offeredGroups('video', video));
        const highlightGroups = countingGroups(keyword.groups, offeredGroups('highlight', video));
        for (const entry of usage) {
            if (isOnVideo && videoGroups.includes(entry.group)) {
                entry.videos.add(video);
            }
            if (highlights.length > 0 && highlightGroups.includes(entry.group)) {
                entry.videos.add(video);
                entry.highlightIds.push(...highlights.map((highlight) => highlight.id));
            }
        }
    }

    return {
        videoCount,
        highlightCount,
        usage: usage.map(({ group, videos: usedVideos, highlightIds }) => ({
            group,
            videoIds: [...usedVideos].map((video) => video.id),
            highlightIds,
            rating: keywordRating([...usedVideos].filter((video) => isSeen(video.status))),
        })),
    };
}

/** Returns the requested keywords that are not in the list of existing ones. */
export function findUnknownKeywords(requested: string[], existing: string[]): string[] {
    return requested.filter((name) => !existing.includes(name));
}
