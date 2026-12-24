import { format } from "date-fns";
import type { VideoDto } from "@/types/types";

// Looking back on seen videos: by the day they were seen, not by when YouTube published them.

type SeenVideo = Pick<VideoDto, "status" | "watchedAt" | "rating">;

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

export type SeenPeriod<Video> = {
    /** "2027" for a year, "2027-03" for a month; null = seen before the date was saved (ADR 0033). */
    key: string | null;
    videos: Video[];
    rating: number | null;
    /** Compared with the rated period before; null when there is none to compare with. */
    change: number | null;
};

const PERIOD_FORMATS = { year: "yyyy", month: "yyyy-MM" };

/** Groups seen videos by the year or month they were seen in: newest first, those without a date last. */
export function groupSeenVideos<Video extends SeenVideo>(videos: Video[], period: "year" | "month"): SeenPeriod<Video>[] {
    const videosByKey = new Map<string | null, Video[]>();
    for (const video of videos.filter(isSeen)) {
        let key: string | null = null;
        if (video.watchedAt) {
            key = format(new Date(video.watchedAt), PERIOD_FORMATS[period]);
        }
        videosByKey.set(key, [...(videosByKey.get(key) ?? []), video]);
    }

    // From old to new, so every period can be compared with the last rated one before it.
    const keys = [...videosByKey.keys()].filter((key) => key !== null).sort();
    const periods: SeenPeriod<Video>[] = [];
    let previousRating: number | null = null;
    for (const key of keys) {
        const periodVideos = videosByKey.get(key)!;
        const rating = averageRating(periodVideos);
        let change: number | null = null;
        if (rating !== null && previousRating !== null) {
            // Rounded again: 8.2 - 7.8 is 0.39999… for the computer.
            change = Math.round((rating - previousRating) * 10) / 10;
        }
        periods.unshift({ key, videos: periodVideos, rating, change });
        previousRating = rating ?? previousRating;
    }

    // Seen at an unknown time, so there is nothing to compare these with.
    const undated = videosByKey.get(null);
    if (undated) {
        periods.push({ key: null, videos: undated, rating: averageRating(undated), change: null });
    }
    return periods;
}

/** The rating to show for "now": this year's, else the one of the last rated year. */
export function latestRatedYear<Video extends SeenVideo>(videos: Video[]): SeenPeriod<Video> | undefined {
    return groupSeenVideos(videos, "year").find((year) => year.rating !== null);
}
