import { describe, expect, it } from "vitest";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import { tagUsage } from "./tag-usage";

describe("tagUsage", () => {
    it("finds the videos and highlights of the kind, in the order of the videos", () => {
        const highlights = [makeHighlight({ id: 21 }), makeHighlight({ id: 22 })];
        const videos = [{ ...testVideo, id: 3 }, { ...testVideo, id: 2, highlights }, { ...testVideo, id: 1 }];
        const tag = {
            usage: [
                { group: "artists" as const, videoIds: [2, 3], highlightIds: [22], rating: null },
                { group: "topics" as const, videoIds: [1], highlightIds: [], rating: null },
            ],
        };

        const usage = tagUsage(tag, "artists", videos);

        expect(usage.videos.map((video) => video.id)).toEqual([3, 2]);
        expect(usage.highlights.map((item) => [item.video.id, item.highlight.id])).toEqual([[2, 22]]);
        expect(tagUsage(tag, "entertainment-highlights", videos)).toEqual({ videos: [], highlights: [] });
    });
});
