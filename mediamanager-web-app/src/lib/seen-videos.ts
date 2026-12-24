import type { VideoDto } from "@/types/types";

/** Watched and archived both mean "seen" (ADR 0034). */
export function isSeen(video: Pick<VideoDto, "status">): boolean {
    return video.status === "watched" || video.status === "archived";
}

/** The average of the rated videos with one decimal, like an album's rating; null when none is rated. */
export function averageRating(videos: Pick<VideoDto, "rating">[]): number | null {
    const ratings = videos.map((video) => video.rating).filter((rating) => rating !== null);
    if (ratings.length === 0) {
        return null;
    }
    const sum = ratings.reduce((total, rating) => total + rating, 0);
    // Multiply before dividing, so e.g. 149 / 20 = 7.45 rounds to 7.5 and not 7.4.
    return Math.round((sum * 10) / ratings.length) / 10;
}
