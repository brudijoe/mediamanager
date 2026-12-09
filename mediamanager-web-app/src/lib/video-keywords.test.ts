import { describe, expect, it } from "vitest";
import type { LinkDto } from "@/types/types";
import { getHighlightKeywords, getVideoKeywords } from "./video-keywords";

function link(keywords: string[], highlightKeywords: string[][]): LinkDto {
    return {
        keywords,
        highlights: highlightKeywords.map((highlight, index) => ({
            id: index + 1,
            linkId: 1,
            description: "Highlight",
            positionSeconds: 0,
            keywords: highlight,
            members: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        })),
    } as unknown as LinkDto;
}

describe("getHighlightKeywords", () => {
    it("collects the keywords of all highlights once", () => {
        expect(getHighlightKeywords(link([], [["sad", "funny"], ["sad"]]))).toEqual(["sad", "funny"]);
    });
});

describe("getVideoKeywords", () => {
    it("adds highlight keywords after the video keywords", () => {
        expect(getVideoKeywords(link(["funny", "cute"], [["sad"]]))).toEqual(["funny", "cute", "sad"]);
    });

    it("lists a keyword on the video and a highlight only once", () => {
        expect(getVideoKeywords(link(["funny"], [["funny"]]))).toEqual(["funny"]);
    });

    it("drops a highlight keyword once no highlight has it anymore", () => {
        expect(getVideoKeywords(link(["funny", "cute"], [[]]))).toEqual(["funny", "cute"]);
    });
});
