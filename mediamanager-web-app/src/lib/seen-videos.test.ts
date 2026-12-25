import { describe, expect, it } from "vitest";
import { averageRating, lastWatchedAt, tagRating } from "./seen-videos";

const rated = (ratings: (number | null)[]) => ratings.map((rating) => ({ rating }));

// The same examples as in the backend's src/lib/average-rating.test.ts, so both round alike (ADR 0041).
describe("averageRating", () => {
    it("is null while nothing is rated", () => {
        expect(averageRating([])).toBeNull();
        expect(averageRating(rated([null, null]))).toBeNull();
    });

    it("ignores unrated items", () => {
        expect(averageRating(rated([8, null, 7]))).toBe(7.5);
    });

    it("rounds normally to one decimal", () => {
        expect(averageRating(rated([7, 7, 8]))).toBe(7.3);
        expect(averageRating(rated([7, 7, 8, 7, 8]))).toBe(7.4);
        // 11 × 7 + 9 × 8 = 149 → 149 / 20 = 7.45 → 7.5
        expect(averageRating(rated([...Array<number>(11).fill(7), ...Array<number>(9).fill(8)]))).toBe(7.5);
    });
});

describe("tagRating", () => {
    it("needs at least 3 rated videos", () => {
        expect(tagRating([{ rating: 10 }, { rating: 10 }, { rating: null }])).toBeNull();
        expect(tagRating([{ rating: 10 }, { rating: 8 }, { rating: 7 }, { rating: null }])).toBe(8.3);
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
