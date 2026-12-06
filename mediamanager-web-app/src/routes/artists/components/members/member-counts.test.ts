import { describe, expect, it } from "vitest";
import type { LinkDto } from "@/types/types";
import { countMemberVideosAndHighlights } from "./member-counts";

function member(id: number): LinkDto["members"][number] {
    return { id, name: `Member ${id}`, status: "active", aliases: [], artistName: "tripleS" };
}

function highlight(id: number, members: LinkDto["members"]): NonNullable<LinkDto["highlights"]>[number] {
    return {
        id,
        linkId: 1,
        description: "Highlight",
        positionSeconds: 0,
        keywords: [],
        members,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

function link(id: number, members: LinkDto["members"], highlights: LinkDto["highlights"]): LinkDto {
    return { id, members, highlights } as LinkDto;
}

describe("countMemberVideosAndHighlights", () => {
    it("counts videos tagged on the video or on a highlight, and only the member's highlights", () => {
        const links = [
            // Tagged on the video, no highlights.
            link(1, [member(1)], []),
            // Only tagged on one of two highlights.
            link(2, [], [highlight(10, [member(1)]), highlight(11, [member(2)])]),
            // Tagged on the video and on two highlights: still one video.
            link(3, [member(1)], [highlight(12, [member(1)]), highlight(13, [member(1), member(2)])]),
            // Not featuring the member at all.
            link(4, [member(2)], [highlight(14, [member(2)])]),
        ];

        expect(countMemberVideosAndHighlights(links, 1)).toEqual({ videoCount: 3, highlightCount: 3 });
    });

    it("returns zero counts when the member is in no video", () => {
        expect(countMemberVideosAndHighlights([], 1)).toEqual({ videoCount: 0, highlightCount: 0 });
    });
});
