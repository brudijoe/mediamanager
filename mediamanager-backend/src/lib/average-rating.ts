/**
 * The average of all rated items (videos or songs) with one decimal; unrated ones are ignored.
 * Null when nothing is rated. The app averages the lists it filters itself with the same rule
 * (`averageRating` in its `lib/average-rating.ts`, ADR 0041); the tests of both use the same examples.
 */
export function averageRating(items: Array<{ rating: number | null }>): number | null {
    const ratings: number[] = [];
    for (const item of items) {
        if (item.rating !== null) {
            ratings.push(item.rating);
        }
    }
    if (ratings.length === 0) {
        return null;
    }

    const sum = ratings.reduce((total, rating) => total + rating, 0);
    // Multiply before dividing, so e.g. 149 / 20 = 7.45 rounds to 7.5 and not 7.4.
    return Math.round((sum * 10) / ratings.length) / 10;
}

/** With fewer, one good or bad video decides the average. */
const MIN_RATED_VIDEOS = 3;

/** The average rating of the videos with a keyword; null when too few are rated to compare it with other keywords. */
export function keywordRating(videos: Array<{ rating: number | null }>): number | null {
    const ratedCount = videos.filter((video) => video.rating !== null).length;
    if (ratedCount < MIN_RATED_VIDEOS) {
        return null;
    }
    return averageRating(videos);
}
