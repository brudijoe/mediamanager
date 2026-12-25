import { describe, expect, it } from "vitest";
import { averageRating, lastWatchedAt } from "./seen-videos";

describe("averageRating", () => {
    it("ignores videos without a rating and rounds to one decimal", () => {
        expect(averageRating([{ rating: 8 }, { rating: null }, { rating: 7 }, { rating: 7 }])).toBe(7.3);
        expect(averageRating([{ rating: null }])).toBeNull();
        expect(averageRating([])).toBeNull();
    });
});

describe("lastWatchedAt", () => {
    const watchedAt = "2026-03-01T12:00:00.000Z";
    const rewatches = [
        { id: 1, watchedAt: "2026-05-01T12:00:00.000Z" },
        { id: 2, watchedAt: "2026-12-24T12:00:00.000Z" },
    ];

    it("finds the last time", () => {
        expect(lastWatchedAt({ status: "watched", watchedAt, rewatches })).toBe("2026-12-24T12:00:00.000Z");
        expect(lastWatchedAt({ status: "watched", watchedAt, rewatches: [] })).toBe(watchedAt);
        expect(lastWatchedAt({ status: "watched", watchedAt: null, rewatches: [] })).toBeNull();
    });

    it("finds none for a video that is open", () => {
        expect(lastWatchedAt({ status: "to-watch", watchedAt, rewatches })).toBeNull();
    });
});
