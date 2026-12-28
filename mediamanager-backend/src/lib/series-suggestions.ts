import { MAX_SERIES_NAME_LENGTH, isInSeries, normalizeTitle } from './subscription-rules.js';

const MAX_SUGGESTIONS = 10;

// "SIGNAL 261222" → "SIGNAL", "Holiday Wish EP.1" → "Holiday Wish", "2판4판 (Ep.2)" → "2판4판".
// "season2" stays: it names the series.
const EPISODE_AT_THE_END = /\s+(?:\((?:EP\.?\s*|#\s*)?\d+\)|(?:EP\.?\s*|#\s*)?\d+)$/i;

/** The parts of a title that can name its series: channels separate them with "|". */
function seriesCandidates(title: string): string[] {
    const parts = title.split(/[|｜]/);
    if (parts.length === 1) {
        return [];
    }
    return parts
        .map((part) => part.trim().replace(EPISODE_AT_THE_END, ''))
        // Only a date or emojis name no series.
        .filter((part) => /\p{L}/u.test(part) && part.length <= MAX_SERIES_NAME_LENGTH);
}

function countVideos(titles: string[], name: string): number {
    return titles.filter((title) => isInSeries(title, name)).length;
}

/** Such a part says nothing about the series, e.g. the group's name. */
function isInMostTitles(titles: string[], { videoCount }: { videoCount: number }): boolean {
    return videoCount > titles.length / 2;
}

/**
 * Suggests the series of a channel: the parts that repeat in its titles, the most frequent first.
 * A part in more than half of the titles is left out.
 */
export function suggestSeries(titles: string[], chosenNames: string[]): Array<{ name: string; videoCount: number }> {
    const candidates = new Map<string, { name: string; titleCount: number }>();
    for (const title of titles) {
        // By key, so a part that is twice in one title counts once.
        const candidatesOfTitle = new Map(seriesCandidates(title).map((name) => [normalizeTitle(name), name]));
        for (const [key, name] of candidatesOfTitle) {
            const known = candidates.get(key);
            candidates.set(key, { name: known?.name ?? name, titleCount: (known?.titleCount ?? 0) + 1 });
        }
    }

    const chosenKeys = new Set(chosenNames.map(normalizeTitle));
    return [...candidates]
        // Counted as a part of its own: "C" is in many titles as a letter, but names no series.
        .filter(([key, { titleCount }]) => titleCount >= 2 && !chosenKeys.has(key))
        // What a rule with this name would match, which can be more.
        .map(([, { name }]) => ({ name, videoCount: countVideos(titles, name) }))
        .filter((suggestion) => !isInMostTitles(titles, suggestion))
        .sort((a, b) => b.videoCount - a.videoCount || a.name.localeCompare(b.name))
        .slice(0, MAX_SUGGESTIONS);
}

/**
 * Suggests which series one video belongs to: all parts of its title, the most likely first. That is the one
 * that repeats most often in the channel's titles, and of equal ones the last, where channels usually name it.
 */
export function suggestSeriesOfTitle(title: string, titles: string[]): Array<{ name: string; videoCount: number }> {
    const names = new Map(seriesCandidates(title).map((name) => [normalizeTitle(name), name]));
    const suggestions = [...names.values()].reverse().map((name) => ({ name, videoCount: countVideos(titles, name) }));
    return suggestions.sort((a, b) =>
        Number(isInMostTitles(titles, a)) - Number(isInMostTitles(titles, b)) || b.videoCount - a.videoCount);
}
