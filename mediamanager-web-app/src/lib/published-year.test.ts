import { describe, expect, it } from "vitest";
import { compareYearsNewestFirst, getPublishedYear, groupByPublishedYear, UNKNOWN_YEAR } from "./published-year";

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

describe("groupByPublishedYear", () => {
    it("groups items by year, newest first, unknown year last", () => {
        const videos = [
            { id: 1, publishedAt: "2023-05-01" },
            { id: 2, publishedAt: null },
            { id: 3, publishedAt: "2025-01-10" },
            { id: 4, publishedAt: "2023-11-20" },
        ];

        const groups = groupByPublishedYear(videos, (video) => video.publishedAt);

        expect(groups.map((group) => group.year)).toEqual(["2025", "2023", UNKNOWN_YEAR]);
        expect(groups[1].items.map((video) => video.id)).toEqual([1, 4]);
    });

    it("returns no groups for an empty list", () => {
        expect(groupByPublishedYear([], () => null)).toEqual([]);
    });
});
