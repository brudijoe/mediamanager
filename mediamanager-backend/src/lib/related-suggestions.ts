import { differenceInCalendarDays } from 'date-fns';

const MAX_SUGGESTIONS = 5;

// In many titles, whatever the video is about, so they do not tell which videos belong together.
const COMMON_WORDS = ['ep', 'episode', 'part', 'pt', 'the', 'and', 'with', 'of', 'sub', 'en', 'eng', 'jp', 'cn', 'mv'];

type SuggestionVideo = {
    id: number;
    title: string | null;
    channelId: string | null;
    publishedAt: string | null;
    groupId: number | null;
};

/** The words of a YouTube title without numbers, so "Hearts Chase EP.1" and "Hearts Chase EP.3" have the same. */
function getTitleWords(video: SuggestionVideo): Set<string> {
    const words = (video.title ?? '')
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .filter((word) => word.length > 1 && !COMMON_WORDS.includes(word));
    return new Set(words);
}

/** How many days lie between two videos; one without a date counts as very far away. */
function daysBetween(first: SuggestionVideo, second: SuggestionVideo): number {
    if (!first.publishedAt || !second.publishedAt) {
        return Number.MAX_SAFE_INTEGER;
    }
    return Math.abs(differenceInCalendarDays(first.publishedAt, second.publishedAt));
}

/**
 * The ids of saved videos that could belong together with this one: from the same channel, with the
 * most words in common in the title. The name of a series is in the title of each episode, but written
 * differently by every channel, so this only suggests and never links by itself (ADR 0051).
 */
export function suggestRelatedVideoIds(video: SuggestionVideo, videos: SuggestionVideo[]): number[] {
    if (!video.channelId) {
        return [];
    }
    const channelVideos = videos.filter((item) => item.channelId === video.channelId);
    const candidates = channelVideos.filter(
        (item) => item.id !== video.id && (item.groupId === null || item.groupId !== video.groupId),
    );

    // A word in most titles of the channel is its own name, not that of a series.
    const maxUses = Math.max(2, channelVideos.length / 2);
    const wordsOfTitles = channelVideos.map(getTitleWords);
    const seriesWords = [...getTitleWords(video)].filter(
        (word) => wordsOfTitles.filter((words) => words.has(word)).length <= maxUses,
    );

    const scored = candidates.map((candidate) => {
        const words = getTitleWords(candidate);
        return {
            id: candidate.id,
            sharedWords: seriesWords.filter((word) => words.has(word)).length,
            days: daysBetween(video, candidate),
        };
    });
    let suggestions = scored.filter((item) => item.sharedWords > 0);
    // Nothing in common, e.g. "1,2,3 IVE 4 EP.1", where all words are the channel's name: then the closest in time.
    // Not for a video with a group: its series is mostly complete, and the closest ones do not belong to it.
    if (suggestions.length === 0 && video.groupId === null) {
        suggestions = scored;
    }
    return suggestions
        .sort((first, second) => second.sharedWords - first.sharedWords || first.days - second.days)
        .slice(0, MAX_SUGGESTIONS)
        .map((item) => item.id);
}
