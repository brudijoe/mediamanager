import { describe, expect, it } from "vitest";
import type { VideoDto } from "@/types/types";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { countVideosPerMember, sortKeywordsByUsage, sortMembersByVideoCount } from "./usage-order";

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

describe("countVideosPerMember / sortMembersByVideoCount", () => {
    const videos = [
        { members: [{ id: 1 }, { id: 2 }] },
        { members: [{ id: 2 }] },
        { members: [{ id: 2 }, { id: 3 }] },
    ] as unknown as VideoDto[];

    it("counts the videos of each member", () => {
        expect(countVideosPerMember(videos)).toEqual(new Map([[1, 1], [2, 3], [3, 1]]));
    });

    it("sorts by video count and keeps the order of members with the same count", () => {
        const members = [{ id: 4 }, { id: 1 }, { id: 3 }, { id: 2 }];
        const sorted = sortMembersByVideoCount(members, countVideosPerMember(videos));
        expect(sorted.map((member) => member.id)).toEqual([2, 1, 3, 4]);
    });
});
