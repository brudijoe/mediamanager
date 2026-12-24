import { describe, expect, it } from "vitest";
import { UNKNOWN_YEAR } from "./published-year";
import { albumPath, artistYearPath, artistSearchPath, artistPath, memberPath, slugify, videoPath, yearFromSegment, tagPath } from "./slug";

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

    it("builds search URLs from artist, section and search", () => {
        expect(artistSearchPath("tripleS", "videos", "funny")).toBe("/artists/triples/videos?q=funny");
        expect(artistSearchPath("tripleS", "highlights", "dance break")).toBe("/artists/triples/highlights?q=dance+break");
    });

    it("keeps a keyword's exact name in its URL, also with a slash", () => {
        expect(tagPath("artists", "dance break")).toBe("/tags/keywords/dance%20break");
        expect(tagPath("topics", "on/off")).toBe("/tags/topics/on%2Foff");
    });

    it("encodes non-Latin slugs so the URL stays valid", () => {
        expect(artistPath("트리플에스")).toBe(`/artists/${encodeURIComponent("트리플에스")}`);
    });

    it("builds the URL of an artist's section", () => {
        expect(artistPath("tripleS", "videos")).toBe("/artists/triples/videos");
        expect(artistPath("tripleS", "music")).toBe("/artists/triples/music");
    });

    it("builds the URL of one year, with \"unknown\" for videos without a date", () => {
        expect(artistYearPath("tripleS", "videos", "2026")).toBe("/artists/triples/videos/2026");
        expect(artistYearPath("tripleS", "videos", UNKNOWN_YEAR)).toBe("/artists/triples/videos/unknown");
        expect(yearFromSegment("unknown")).toBe(UNKNOWN_YEAR);
        expect(yearFromSegment("2026")).toBe("2026");
    });
});
