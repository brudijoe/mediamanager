import { describe, expect, it } from "vitest";
import { getRatingLevel, matchesRatingFilter } from "./rating";

describe("matchesRatingFilter", () => {
    it("keeps videos with at least the chosen rating", () => {
        expect(matchesRatingFilter(9, "9")).toBe(true);
        expect(matchesRatingFilter(10, "9")).toBe(true);
        expect(matchesRatingFilter(8, "9")).toBe(false);
    });

    it("compares album averages with the minimum", () => {
        expect(matchesRatingFilter(8.7, "8")).toBe(true);
        expect(matchesRatingFilter(8.7, "9")).toBe(false);
    });

    it("hides unrated items unless all are shown", () => {
        expect(matchesRatingFilter(null, "8")).toBe(false);
        expect(matchesRatingFilter(null, "all")).toBe(true);
    });
});

describe("getRatingLevel", () => {
    it("uses the whole number below the rating, so 7.0 up to 7.999… is level 7", () => {
        expect(getRatingLevel(7)).toBe(7);
        expect(getRatingLevel(7.5)).toBe(7);
        expect(getRatingLevel(7.999999)).toBe(7);
        expect(getRatingLevel(8)).toBe(8);
    });

    it("stays between 1 and 10", () => {
        expect(getRatingLevel(10)).toBe(10);
        expect(getRatingLevel(0.5)).toBe(1);
    });
});
