import { describe, expect, it } from "vitest";
import type { VideoDto } from "@/types/types";
import { countMemberVideosAndHighlights } from "./member-counts";

function member(id: number): VideoDto["members"][number] {
    return { id, name: `Member ${id}`, status: "active", aliases: [], artistName: "tripleS" };
}

function highlight(id: number, members: VideoDto["members"]): NonNullable<VideoDto["highlights"]>[number] {
    return {
        id,
        videoId: 1,
        description: "Highlight",
        positionSeconds: 0,
        endSeconds: null,
        rating: null,
        keywords: [],
        members,
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

function video(id: number, members: VideoDto["members"], highlights: VideoDto["highlights"]): VideoDto {
    return { id, members, highlights } as VideoDto;
}

describe("countMemberVideosAndHighlights", () => {
    it("counts videos tagged on the video or on a highlight, and only the member's highlights", () => {
        const videos = [
            // Tagged on the video, no highlights.
            video(1, [member(1)], []),
            // Only tagged on one of two highlights.
            video(2, [], [highlight(10, [member(1)]), highlight(11, [member(2)])]),
            // Tagged on the video and on two highlights: still one video.
            video(3, [member(1)], [highlight(12, [member(1)]), highlight(13, [member(1), member(2)])]),
            // Not featuring the member at all.
            video(4, [member(2)], [highlight(14, [member(2)])]),
        ];

        expect(countMemberVideosAndHighlights(videos, 1)).toEqual({ videoCount: 3, highlightCount: 3 });
    });

    it("returns zero counts when the member is in no video", () => {
        expect(countMemberVideosAndHighlights([], 1)).toEqual({ videoCount: 0, highlightCount: 0 });
    });
});
