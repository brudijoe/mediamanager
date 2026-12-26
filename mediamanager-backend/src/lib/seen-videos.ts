// Both mean "seen": watched videos join the artist's collection, archived ones are only
// kept for looking back on a year (ADR 0034).
export const SEEN_STATUSES = ['watched', 'archived'];

export function isSeen(status: string): boolean {
    return SEEN_STATUSES.includes(status);
}

type WatchedVideo = { status: string; watchedAt: Date | null };

/**
 * The last time a video was seen (ADR 0039); `rewatches` come oldest first. Null when it was not
 * seen yet, or once at an unknown time (before ADR 0033).
 */
export function lastWatchedAt(video: WatchedVideo, rewatches: Array<{ watchedAt: Date }>): Date | null {
    if (!isSeen(video.status)) {
        return null;
    }
    return rewatches.at(-1)?.watchedAt ?? video.watchedAt;
}
