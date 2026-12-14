import { describe, expect, it } from "vitest";
import type { VideoDto } from "@/types/types";
import { getHighlightKeywords, getVideoKeywords } from "./video-keywords";

function video(keywords: string[], highlightKeywords: string[][]): VideoDto {
    return {
        keywords,
        highlights: highlightKeywords.map((highlight, index) => ({
            id: index + 1,
            videoId: 1,
            description: "Highlight",
            positionSeconds: 0,
            keywords: highlight,
            members: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        })),
    } as unknown as VideoDto;
}

describe("getHighlightKeywords", () => {
    it("collects the keywords of all highlights once", () => {
        expect(getHighlightKeywords(video([], [["sad", "funny"], ["sad"]]))).toEqual(["sad", "funny"]);
    });
});

describe("getVideoKeywords", () => {
    it("adds highlight keywords after the video keywords", () => {
        expect(getVideoKeywords(video(["funny", "cute"], [["sad"]]))).toEqual(["funny", "cute", "sad"]);
    });

    it("lists a keyword on the video and a highlight only once", () => {
        expect(getVideoKeywords(video(["funny"], [["funny"]]))).toEqual(["funny"]);
    });

    it("drops a highlight keyword once no highlight has it anymore", () => {
        expect(getVideoKeywords(video(["funny", "cute"], [[]]))).toEqual(["funny", "cute"]);
    });
});
