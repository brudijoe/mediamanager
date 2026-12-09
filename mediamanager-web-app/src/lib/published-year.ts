// Videos are grouped by when YouTube published them, not by when they were saved.
// Some videos have no known publication date, so they get their own group.
export const UNKNOWN_YEAR = "Unknown year";

/** Returns the year from a "YYYY-MM-DD" date, or UNKNOWN_YEAR when it is missing. */
export function getPublishedYear(publishedAt: string | null): string {
    return publishedAt?.slice(0, 4) ?? UNKNOWN_YEAR;
}

/** Sort callback: newest year first, the unknown year always last. */
export function compareYearsNewestFirst(first: string, second: string): number {
    if (first === UNKNOWN_YEAR) return 1;
    if (second === UNKNOWN_YEAR) return -1;
    return second.localeCompare(first);
}

export type YearGroup<T> = {
    year: string;
    items: T[];
};

/**
 * Groups items by their publication year, newest year first.
 * The order of the items inside a year stays as it was.
 */
export function groupByPublishedYear<T>(
    items: T[],
    getPublishedAt: (item: T) => string | null,
): YearGroup<T>[] {
    const itemsByYear = new Map<string, T[]>();
    items.forEach((item) => {
        const year = getPublishedYear(getPublishedAt(item));
        if (!itemsByYear.has(year)) {
            itemsByYear.set(year, []);
        }
        itemsByYear.get(year)!.push(item);
    });

    const years = Array.from(itemsByYear.keys()).sort(compareYearsNewestFirst);
    return years.map((year) => ({ year, items: itemsByYear.get(year)! }));
}
