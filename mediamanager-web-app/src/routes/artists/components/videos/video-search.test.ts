import { describe, expect, it } from "vitest";
import type { LinkDto } from "@/types/types";
import { matchesVideoSearch } from "./video-search";

function member(name: string, artistName = "tripleS"): LinkDto["members"][number] {
    return { id: name.length, name, status: "active", aliases: [], artistName };
}

function link(overrides: Partial<LinkDto> = {}): LinkDto {
    return {
        id: 1,
        url: "https://youtube.com/watch?v=1",
        thumbnailUrl: null,
        refreshRemainingMs: 0,
        title: "Badge War",
        description: null,
        channelName: null,
        channelId: null,
        publishedAt: null,
        englishSubtitles: null,
        subtitleCheckedAt: null,
        subtitleCheckFailed: false,
        playableInEmbed: null,
        positionSeconds: null,
        durationSeconds: null,
        rating: null,
        status: "watched",
        artistId: 1,
        artistName: "tripleS",
        artistGenre: "K-Pop",
        isCollaboration: false,
        keywords: ["dance"],
        members: [member("Nakyoung"), member("Yooyeon")],
        highlights: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("matchesVideoSearch", () => {
    it("matches every video for an empty search", () => {
        expect(matchesVideoSearch(link(), "")).toBe(true);
        expect(matchesVideoSearch(link(), "   ")).toBe(true);
    });

    it("finds members and keywords, ignoring case", () => {
        expect(matchesVideoSearch(link(), "NAKY")).toBe(true);
        expect(matchesVideoSearch(link(), "Dance")).toBe(true);
        expect(matchesVideoSearch(link(), "cooking")).toBe(false);
    });

    it("needs every word to match", () => {
        expect(matchesVideoSearch(link(), "nakyoung dance")).toBe(true);
        expect(matchesVideoSearch(link(), "nakyoung yooyeon")).toBe(true);
        expect(matchesVideoSearch(link(), "nakyoung cooking")).toBe(false);
    });

    it("finds keywords of highlights", () => {
        const highlight = { keywords: ["bickering"] } as NonNullable<LinkDto["highlights"]>[number];
        expect(matchesVideoSearch(link({ highlights: [highlight] }), "bicker")).toBe(true);
    });

    it("finds guest members by their artist name", () => {
        const withGuest = link({ members: [member("Karina", "aespa")] });
        expect(matchesVideoSearch(withGuest, "aespa")).toBe(true);
        expect(matchesVideoSearch(link(), "triples")).toBe(false);
    });
});
