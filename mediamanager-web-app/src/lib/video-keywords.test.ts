import { describe, expect, it } from "vitest";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { getEditableKeywords, getHighlightKeywords, getVideoKeywords } from "./video-keywords";

function video(keywords: string[], highlightKeywords: string[][]): VideoDto {
    const highlights = highlightKeywords.map((highlight, index) => makeHighlight({ id: index + 1, keywords: highlight }));
    return { ...testVideo, keywords, highlights };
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

describe("getEditableKeywords", () => {
    it("leaves a keyword that a highlight has, too, to the highlight", () => {
        expect(getEditableKeywords(video(["funny", "cute"], [["funny"]]))).toEqual(["cute"]);
    });

    it("keeps a topic of Entertainment that is also a moment of a highlight", () => {
        expect(getEditableKeywords({ ...video(["science"], [["science"]]), entertainmentChannelId: 3 })).toEqual(["science"]);
    });
});
