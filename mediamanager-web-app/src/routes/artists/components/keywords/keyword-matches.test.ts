import { describe, expect, it } from "vitest";
import type { VideoDto, VideoHighlightDto } from "@/types/types";
import { findKeywordMatches } from "./keyword-matches";

function highlight(id: number, keywords: VideoHighlightDto["keywords"]): VideoHighlightDto {
    return {
        id,
        videoId: 1,
        description: `Highlight ${id}`,
        positionSeconds: 10,
        endSeconds: null,
        rating: null,
        keywords,
        members: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

function makeVideo(id: number, overrides: Partial<VideoDto>): VideoDto {
    return {
        id,
        url: `https://youtube.com/watch?v=${id}`,
        thumbnailUrl: null,
        refreshRemainingMs: 0,
        title: `Video ${id}`,
        description: null,
        channelName: null,
        channelId: null,
        publishedAt: null,
        englishSubtitles: null,
        subtitleCheckedAt: null,
        subtitleCheckFailed: false,
        subtitlesNeeded: true,
        positionSeconds: null,
        durationSeconds: null,
        rating: null,
        skipped: false,
        status: "watched",
        artistId: 1,
        artistName: "tripleS",
        isCollaboration: false,
        keywords: [],
        members: [],
        highlights: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("findKeywordMatches", () => {
    it("finds videos with the keyword on the video", () => {
        const allVideos = [makeVideo(1, { keywords: ["funny"] }), makeVideo(2, { keywords: ["cute"] })];

        const { videos, highlights } = findKeywordMatches(allVideos, 1, "funny");

        expect(videos.map((video) => video.id)).toEqual([1]);
        expect(highlights).toEqual([]);
    });

    it("finds highlights with the keyword and lists their video too", () => {
        const allVideos = [makeVideo(1, { highlights: [highlight(10, ["funny"]), highlight(11, ["sad"])] })];

        const { videos, highlights } = findKeywordMatches(allVideos, 1, "funny");

        expect(videos.map((video) => video.id)).toEqual([1]);
        expect(highlights.map((item) => item.highlight.id)).toEqual([10]);
    });

    it("ignores videos of other artists", () => {
        const allVideos = [makeVideo(1, { artistId: 2, keywords: ["funny"], highlights: [highlight(10, ["funny"])] })];

        expect(findKeywordMatches(allVideos, 1, "funny")).toEqual({ videos: [], highlights: [] });
    });

    it("ignores videos that are not watched, including their highlights", () => {
        const allVideos = [
            makeVideo(1, { keywords: ["funny"] }),
            makeVideo(2, { status: "to-watch", keywords: ["funny"], highlights: [highlight(10, ["funny"])] }),
        ];

        const { videos, highlights } = findKeywordMatches(allVideos, 1, "funny");

        expect(videos.map((video) => video.id)).toEqual([1]);
        expect(highlights).toEqual([]);
    });

    it("ignores the case of the keyword", () => {
        const allVideos = [makeVideo(1, { keywords: ["funny"] })];

        expect(findKeywordMatches(allVideos, 1, "Funny").videos).toHaveLength(1);
    });
});
