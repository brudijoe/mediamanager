import { differenceInDays } from "date-fns";
import { formatAge } from "@/lib/format-date";
import { getRatingLevel } from "@/lib/rating";

// The colors of the ratings, from green (10) to red (1).
// Full class names, so Tailwind finds them in the source.
const levelClassNames: Record<number, string> = {
    10: "text-rating-10",
    9: "text-rating-9",
    8: "text-rating-8",
    7: "text-rating-7",
    6: "text-rating-6",
    5: "text-rating-5",
    4: "text-rating-4",
    3: "text-rating-3",
    2: "text-rating-2",
    1: "text-rating-1",
};

type VideoAgeProps = {
    publishedAt: Date;
    now: Date;
};

/**
 * "2 days ago", the redder the longer a new video has been waiting for a decision.
 * One level per day: 10 (green) up to "1 day ago", 1 (red) from "10 days ago" on, which then stays.
 * Only colored text: a badge in these colors is always a rating.
 */
export function VideoAge({ publishedAt, now }: VideoAgeProps) {
    const level = getRatingLevel(11 - differenceInDays(now, publishedAt));
    return <span className={levelClassNames[level]}>{formatAge(publishedAt, now)}</span>;
}
