import { describe, expect, it } from "vitest";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { tagUsage } from "./tag-usage";

const highlight = makeHighlight({ keywords: ["funny"] });
const base: VideoDto = { ...testVideo, keywords: [], highlights: [], artistId: null, entertainmentChannelId: null };
const artistVideo: VideoDto = { ...base, id: 1, artistId: 1, keywords: ["funny"] };
const showVideo: VideoDto = { ...base, id: 2, entertainmentChannelId: 3, highlights: [highlight] };

function ids(usage: ReturnType<typeof tagUsage>) {
    return { videos: usage.videos.map((video) => video.id), highlights: usage.highlights.map((item) => item.video.id) };
}

describe("tagUsage", () => {
    it("counts a tag of two kinds only where it is used as this kind", () => {
        const funny = { name: "funny", groups: ["artists" as const, "entertainment-highlights" as const] };

        expect(ids(tagUsage(funny, "artists", [artistVideo, showVideo]))).toEqual({ videos: [1], highlights: [] });
        expect(ids(tagUsage(funny, "entertainment-highlights", [artistVideo, showVideo]))).toEqual({ videos: [2], highlights: [2] });
    });

    it("also counts items that are no longer offered the tag", () => {
        const funny = { name: "funny", groups: ["artists" as const] };

        expect(ids(tagUsage(funny, "artists", [showVideo]))).toEqual({ videos: [2], highlights: [2] });
    });
});
