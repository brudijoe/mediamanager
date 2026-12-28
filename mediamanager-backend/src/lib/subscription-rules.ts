import type { subscriptionSeriesTable, subscriptionsTable } from '../db/schema.js';

// Decides which new videos of a subscribed channel are shown (ADR 0053).

export type SeriesRule = Pick<typeof subscriptionSeriesTable.$inferSelect, 'name' | 'action'>;

export type SubscriptionRules =
    & Pick<typeof subscriptionsTable.$inferSelect, 'everythingElse' | 'minSeconds' | 'maxSeconds'>
    & { series: SeriesRule[] };

export type HiddenReason = 'series' | 'not-in-series' | 'too-short' | 'too-long' | 'length-unknown';

// Longer than any real series; also keeps the search in the titles cheap.
export const MAX_SERIES_NAME_LENGTH = 100;
/** Per channel. */
export const MAX_SERIES = 100;

type Decision =
    | { isShown: true }
    // seriesName: which series hides it; null for every other reason.
    | { isShown: false; reason: HiddenReason; seriesName: string | null };

/**
 * Titles and series are compared in this form: channels write the same series in upper and lower
 * case, with double spaces or in decorated letters ("𝕊𝕙𝕠𝕨").
 */
export function normalizeTitle(text: string): string {
    return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function isInSeries(title: string, seriesName: string): boolean {
    return normalizeTitle(title).includes(normalizeTitle(seriesName));
}

function hidden(reason: HiddenReason, seriesName: string | null = null): Decision {
    return { isShown: false, reason, seriesName };
}

export function applySubscriptionRules(
    video: { title: string; durationSeconds: number | null },
    rules: SubscriptionRules,
): Decision {
    const matchingSeries = rules.series.filter((series) => isInSeries(video.title, series.name));

    // "Show" wins when a title names both, so nothing wanted is missed.
    if (matchingSeries.some((series) => series.action === 'show')) {
        return { isShown: true };
    }
    if (matchingSeries.length > 0) {
        return hidden('series', matchingSeries[0].name);
    }

    if (rules.everythingElse === 'show') {
        return { isShown: true };
    }
    if (rules.everythingElse === 'hide') {
        return hidden('not-in-series');
    }

    if (rules.minSeconds === null && rules.maxSeconds === null) {
        return { isShown: true };
    }
    if (video.durationSeconds === null) {
        return hidden('length-unknown');
    }
    if (rules.minSeconds !== null && video.durationSeconds < rules.minSeconds) {
        return hidden('too-short');
    }
    if (rules.maxSeconds !== null && video.durationSeconds > rules.maxSeconds) {
        return hidden('too-long');
    }
    return { isShown: true };
}
