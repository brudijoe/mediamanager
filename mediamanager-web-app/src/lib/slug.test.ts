import { describe, expect, it } from "vitest";
import { albumPath, keywordPath, artistPath, memberPath, slugify, videoPath } from "./slug";

describe("slugify", () => {
    it.each([
        ["tripleS", "triples"],
        ["Chae Won", "chae-won"],
        ["  (G)I-DLE  ", "g-i-dle"],
        ["Beyoncé", "beyonce"],
        ["Kep1er", "kep1er"],
        ["트리플에스", "트리플에스"],
    ])("turns %j into %j", (name, slug) => {
        expect(slugify(name)).toBe(slug);
    });

    it("gives the same slug for different spellings of one name", () => {
        expect(slugify("tripleS")).toBe(slugify("TRIPLES"));
    });
});

describe("paths", () => {
    it("builds artist and member URLs from their names", () => {
        expect(artistPath("tripleS")).toBe("/artists/triples");
        expect(memberPath("tripleS", "Chae Won")).toBe("/artists/triples/members/chae-won");
    });

    it("builds album URLs from artist, year and album id", () => {
        expect(albumPath("tripleS", 2026, 12)).toBe("/artists/triples/music/2026/12");
    });

    it("builds video URLs from artist, published year and video id", () => {
        expect(videoPath("tripleS", "2026-03-12", 21)).toBe("/artists/triples/videos/2026/21");
        // YouTube does not always provide a date.
        expect(videoPath("tripleS", null, 21)).toBe("/artists/triples/videos/unknown/21");
    });

    it("builds keyword URLs from artist and keyword", () => {
        expect(keywordPath("tripleS", "funny")).toBe("/artists/triples/keywords/funny");
    });

    it("encodes non-Latin slugs so the URL stays valid", () => {
        expect(artistPath("트리플에스")).toBe(`/artists/${encodeURIComponent("트리플에스")}`);
    });

    it("adds the artist tab, except for the default videos tab", () => {
        expect(artistPath("tripleS", "videos")).toBe("/artists/triples");
        expect(artistPath("tripleS", "music")).toBe("/artists/triples?tab=music");
    });
});
