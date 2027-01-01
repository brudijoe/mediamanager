import { describe, expect, it } from "vitest";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { sortKeywordsByUsage, sortMembersByVideoCount } from "./usage-order";

function keyword(name: string, videoCount: number, highlightCount = 0) {
    return makeKeyword({ id: name.length, name, videoCount, highlightCount });
}

describe("sortKeywordsByUsage", () => {
    it("puts the keywords with the most videos first", () => {
        const sorted = sortKeywordsByUsage([keyword("cool", 1), keyword("funny", 91), keyword("cute", 9)]);
        expect(sorted.map((item) => item.name)).toEqual(["funny", "cute", "cool"]);
    });

    it("breaks ties by highlights, then by name", () => {
        const sorted = sortKeywordsByUsage([keyword("sad", 2, 1), keyword("mocking", 2, 1), keyword("teasing", 2, 4)]);
        expect(sorted.map((item) => item.name)).toEqual(["teasing", "mocking", "sad"]);
    });
});

describe("sortMembersByVideoCount", () => {
    it("sorts by video count and keeps the order of members with the same count", () => {
        const members = [{ id: 4, videoCount: 0 }, { id: 1, videoCount: 1 }, { id: 3, videoCount: 1 }, { id: 2, videoCount: 3 }];
        expect(sortMembersByVideoCount(members).map((member) => member.id)).toEqual([2, 1, 3, 4]);
    });
});
