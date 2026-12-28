import type { Context } from 'hono';
import { differenceInMilliseconds } from 'date-fns';

// Each refresh asks YouTube, so the same video has to wait a while before the next one. Saved and new
// videos share this rule.
export const REFRESH_COOLDOWN_MINUTES = 5;

/** How long until the video can be refreshed again; 0 when it can be now. */
export function refreshRemainingMsUntil(refreshAvailableAt: Date | null | undefined): number {
    if (!refreshAvailableAt) {
        return 0;
    }
    return Math.max(0, differenceInMilliseconds(refreshAvailableAt, new Date()));
}

/** The answer to a refresh that comes too early. */
export function cooldownResponse(context: Context, refreshAvailableAt: Date | null) {
    const refreshRemainingMs = refreshRemainingMsUntil(refreshAvailableAt);
    return context.json({
        error: 'Refresh cooldown active.',
        refreshRemainingMs,
    }, 429, {
        'Retry-After': String(Math.ceil(refreshRemainingMs / 1000)),
    });
}
