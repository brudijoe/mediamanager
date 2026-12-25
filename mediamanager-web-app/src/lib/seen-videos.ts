import type { VideoDto } from "@/types/types";

/** Watched and archived both mean "seen" (ADR 0034). */
export function isSeen(video: Pick<VideoDto, "status">): boolean {
    return video.status === "watched" || video.status === "archived";
}

/** The last time a video was seen (ADR 0039). Null when it was not seen yet, or once at an unknown time (before ADR 0033). */
export function lastWatchedAt(video: Pick<VideoDto, "status" | "watchedAt" | "rewatches">): string | null {
    if (!isSeen(video)) {
        return null;
    }
    // The backend sends the oldest first.
    return video.rewatches.at(-1)?.watchedAt ?? video.watchedAt;
}

/**
 * The average of the rated videos (or songs) with one decimal; null when none is rated. Only for lists
 * the app puts together itself (filters, years, keywords): the overall ratings of artists and channels
 * come from the backend, which uses the same rule (`lib/average-rating.ts` there, ADR 0041).
 */
export function averageRating(items: { rating: number | null }[]): number | null {
    const ratings = items.map((item) => item.rating).filter((rating) => rating !== null);
    if (ratings.length === 0) {
        return null;
    }
    const sum = ratings.reduce((total, rating) => total + rating, 0);
    // Multiply before dividing, so e.g. 149 / 20 = 7.45 rounds to 7.5 and not 7.4.
    return Math.round((sum * 10) / ratings.length) / 10;
}

/** With fewer, one good or bad video decides the average. */
const MIN_RATED_VIDEOS = 3;

/** The average rating of the videos with a tag; null when too few are rated to compare it with other tags. */
export function tagRating(videos: Pick<VideoDto, "rating">[]): number | null {
    const ratedCount = videos.filter((video) => video.rating !== null).length;
    if (ratedCount < MIN_RATED_VIDEOS) {
        return null;
    }
    return averageRating(videos);
}
