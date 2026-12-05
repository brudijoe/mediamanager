import { describe, expect, it } from "vitest";
import { compareYearsNewestFirst, getPublishedYear, UNKNOWN_YEAR } from "./published-year";

describe("getPublishedYear", () => {
    it("returns the year of the publication date", () => {
        expect(getPublishedYear("2024-07-15")).toBe("2024");
    });

    it("returns the unknown year when the date is missing", () => {
        expect(getPublishedYear(null)).toBe(UNKNOWN_YEAR);
    });
});

describe("compareYearsNewestFirst", () => {
    it("sorts newest first and keeps the unknown year last", () => {
        const years = ["2022", UNKNOWN_YEAR, "2025", "2023"];
        expect(years.sort(compareYearsNewestFirst)).toEqual(["2025", "2023", "2022", UNKNOWN_YEAR]);
    });
});
