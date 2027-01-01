/**
 * The average of the rated videos (or songs) with one decimal; null when none is rated. Only for lists
 * the app puts together itself (filters, years): the overall ratings of artists, channels and keywords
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
