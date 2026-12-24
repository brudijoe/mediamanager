import { describe, expect, it } from "vitest";
import { averageRating } from "./seen-videos";

describe("averageRating", () => {
    it("ignores videos without a rating and rounds to one decimal", () => {
        expect(averageRating([{ rating: 8 }, { rating: null }, { rating: 7 }, { rating: 7 }])).toBe(7.3);
        expect(averageRating([{ rating: null }])).toBeNull();
        expect(averageRating([])).toBeNull();
    });
});
