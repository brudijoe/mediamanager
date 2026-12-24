import { describe, expect, it } from "vitest";
import { averageRating, groupSeenVideos, latestRatedYear } from "./seen-videos";

function seen(watchedAt: string | null, rating: number | null, status: "watched" | "archived" | "watching" = "watched") {
    return { watchedAt, rating, status };
}

describe("averageRating", () => {
    it("ignores videos without a rating and rounds to one decimal", () => {
        expect(averageRating([{ rating: 8 }, { rating: null }, { rating: 7 }, { rating: 7 }])).toBe(7.3);
        expect(averageRating([{ rating: null }])).toBeNull();
        expect(averageRating([])).toBeNull();
    });
});

describe("groupSeenVideos", () => {
    it("counts watched and archived videos by the year they were seen, newest first", () => {
        const years = groupSeenVideos([
            seen("2027-02-01T12:00:00.000Z", 8),
            seen("2028-05-01T12:00:00.000Z", 6, "archived"),
            seen("2028-06-01T12:00:00.000Z", 9),
            seen("2028-06-02T12:00:00.000Z", 10, "watching"),
            seen(null, 5),
        ], "year");

        expect(years.map(({ key, rating, change, videos }) => ({ key, rating, change, count: videos.length }))).toEqual([
            { key: "2028", rating: 7.5, change: -0.5, count: 2 },
            { key: "2027", rating: 8, change: null, count: 1 },
            // Without a date: last, and never compared.
            { key: null, rating: 5, change: null, count: 1 },
        ]);
    });

    it("compares a month with the last rated month before it", () => {
        const months = groupSeenVideos([
            seen("2027-01-10T12:00:00.000Z", 7),
            seen("2027-02-10T12:00:00.000Z", null),
            seen("2027-03-10T12:00:00.000Z", 9),
        ], "month");

        expect(months.map(({ key, change }) => [key, change])).toEqual([["2027-03", 2], ["2027-02", null], ["2027-01", null]]);
    });
});

describe("latestRatedYear", () => {
    it("falls back to the last rated year, then to the videos without a date", () => {
        const older = seen("2027-02-01T12:00:00.000Z", 8);
        expect(latestRatedYear([seen("2028-01-01T12:00:00.000Z", null), older])?.key).toBe("2027");
        expect(latestRatedYear([seen(null, 6)])).toMatchObject({ key: null, rating: 6 });
        expect(latestRatedYear([seen(null, null)])).toBeUndefined();
    });
});
