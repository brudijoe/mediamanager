import { describe, expect, it } from "vitest";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto, VideoHighlightDto } from "@/types/types";
import { matchesHighlightSearch } from "./highlight-search";

const chaeWon = { id: 1, name: "ChaeWon", status: "active" as const, aliases: [], artistName: "tripleS" };
const karina = { id: 2, name: "Karina", status: "active" as const, aliases: [], artistName: "aespa" };

const video: VideoDto = { ...testVideo, artistName: "tripleS", description: "Badge war", title: "SIGNAL 250101" };

function highlight(overrides: Partial<VideoHighlightDto> = {}): VideoHighlightDto {
    return {
        id: 1,
        videoId: video.id,
        description: null,
        positionSeconds: 565,
        endSeconds: 590,
        rating: null,
        keywords: ["bickering"],
        members: [chaeWon],
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("matchesHighlightSearch", () => {
    it("matches every highlight for an empty search", () => {
        expect(matchesHighlightSearch({ highlight: highlight(), video }, " ")).toBe(true);
    });

    it("finds members, keywords and the description, ignoring case and punctuation", () => {
        const item = { highlight: highlight({ description: "Trips over the cable" }), video };
        expect(matchesHighlightSearch(item, "CHAEWON, bickering")).toBe(true);
        expect(matchesHighlightSearch(item, "cable")).toBe(true);
        expect(matchesHighlightSearch(item, "chaewon cooking")).toBe(false);
    });

    it("finds a highlight by the name of its video", () => {
        expect(matchesHighlightSearch({ highlight: highlight(), video }, "badge chaewon")).toBe(true);
    });

    it("finds guest members by their artist name", () => {
        expect(matchesHighlightSearch({ highlight: highlight({ members: [karina] }), video }, "aespa")).toBe(true);
        expect(matchesHighlightSearch({ highlight: highlight(), video }, "aespa")).toBe(false);
    });
});
