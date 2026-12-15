/**
 * The level of a rating: the whole number below it, so 7.0 up to 7.999… is level 7.
 * Averages (albums) are decimals, single ratings (videos, songs) whole numbers.
 */
export function getRatingLevel(rating: number): number {
    const level = Math.floor(rating);
    if (level > 10) {
        return 10;
    }
    if (level < 1) {
        return 1;
    }
    return level;
}

/**
 * Choices of a "Rating" filter for videos and releases. The value is the minimum rating;
 * "all" also keeps items without a rating. (Songs have their own list: there "All" still
 * leaves out unrated songs.)
 */
export const ratingFilterItems = [
    { label: "10", value: "10" },
    { label: "9+", value: "9" },
    { label: "8+", value: "8" },
    { label: "All", value: "all" },
];

/** True if the rating reaches the chosen minimum, e.g. an album average of 8.7 for "8+" but not for "9+". */
export function matchesRatingFilter(rating: number | null, minRating: string): boolean {
    if (minRating === "all") {
        return true;
    }
    if (rating === null) {
        return false;
    }
    return rating >= Number(minRating);
}

/** The filter value from the URL, or "all" when it is missing or unknown. */
export function readRatingFilter(value: string | null): string {
    const isKnown = ratingFilterItems.some((item) => item.value === value);
    if (isKnown && value) {
        return value;
    }
    return "all";
}
