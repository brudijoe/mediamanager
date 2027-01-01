import { describe, expect, it } from "vitest";
import type { VideoDto } from "@/types/types";
import { matchesVideoSearch } from "./video-search";

function member(name: string, artistName = "tripleS"): VideoDto["members"][number] {
    return { id: name.length, name, status: "active", aliases: [], artistName };
}

function video(overrides: Partial<VideoDto> = {}): VideoDto {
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
        subtitlesNeeded: true,
        positionSeconds: null,
        durationSeconds: null,
        rating: null,
        skipped: false,
        status: "watched",
        artistId: 1,
        artistName: "tripleS",
        artists: [{ id: 1, name: "tripleS" }],
        artistChannelId: null,
        entertainmentChannelId: null,
        isCollaboration: false,
        keywords: ["dance"],
        members: [member("Nakyoung"), member("Yooyeon")],
        highlights: [],
        framesBlocked: false,
        isSeen: false,
        watchedAt: null,
        lastWatchedAt: null,
        rewatches: [],
        groupVideoIds: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("matchesVideoSearch", () => {
    it("matches every video for an empty search", () => {
        expect(matchesVideoSearch(video(), "")).toBe(true);
        expect(matchesVideoSearch(video(), "   ")).toBe(true);
    });

    it("finds members and keywords, ignoring case", () => {
        expect(matchesVideoSearch(video(), "NAKY")).toBe(true);
        expect(matchesVideoSearch(video(), "Dance")).toBe(true);
        expect(matchesVideoSearch(video(), "cooking")).toBe(false);
    });

    it("needs every word to match", () => {
        expect(matchesVideoSearch(video(), "nakyoung dance")).toBe(true);
        expect(matchesVideoSearch(video(), "nakyoung yooyeon")).toBe(true);
        expect(matchesVideoSearch(video(), "nakyoung cooking")).toBe(false);
    });

    it("finds keywords of highlights", () => {
        const highlight = { keywords: ["bickering"] } as NonNullable<VideoDto["highlights"]>[number];
        expect(matchesVideoSearch(video({ highlights: [highlight] }), "bicker")).toBe(true);
    });

    it("finds a copied highlight title with commas and the middle dot", () => {
        const highlight = { keywords: ["bickering", "funny"] } as NonNullable<VideoDto["highlights"]>[number];
        const withHighlight = video({ highlights: [highlight] });
        expect(matchesVideoSearch(withHighlight, "Yooyeon, Nakyoung · bickering, funny")).toBe(true);
        expect(matchesVideoSearch(withHighlight, "Yooyeon, Nakyoung")).toBe(true);
        expect(matchesVideoSearch(withHighlight, "Yooyeon, Nakyoung · cooking")).toBe(false);
    });

    it("matches every video for a search of only punctuation", () => {
        expect(matchesVideoSearch(video(), " , · ")).toBe(true);
    });

    it("finds words of the video's description", () => {
        const described = video({ description: "Behind the scenes of the Seoul concert" });
        expect(matchesVideoSearch(described, "seoul")).toBe(true);
        expect(matchesVideoSearch(described, "nakyoung concert")).toBe(true);
        expect(matchesVideoSearch(video(), "seoul")).toBe(false);
    });

    it("finds words of a highlight's description", () => {
        const highlight = { keywords: [], description: "Yooyeon trips over the cable" } as unknown as NonNullable<
            VideoDto["highlights"]
        >[number];
        expect(matchesVideoSearch(video({ highlights: [highlight] }), "cable")).toBe(true);
    });

    it("finds guest members by their artist name", () => {
        const withGuest = video({ members: [member("Karina", "aespa")] });
        expect(matchesVideoSearch(withGuest, "aespa")).toBe(true);
        expect(matchesVideoSearch(video(), "triples")).toBe(false);
    });
});
