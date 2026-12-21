import { describe, expect, it } from "vitest";
import { followMembersAndKeywords, formatHighlightTime, highlightTitle, onlyHighlightTitle } from "./highlight-label";

const hayeon = { name: "HaYeon" };
const chaewon = { name: "ChaeWon" };

describe("highlightTitle", () => {
    it("uses the description when there is one", () => {
        expect(highlightTitle({ description: " Bickering about snacks ", members: [hayeon], keywords: ["funny"] }))
            .toBe("Bickering about snacks");
    });

    it("names a highlight without description after its members and keywords", () => {
        expect(highlightTitle({ description: null, members: [hayeon, chaewon], keywords: ["funny", "bickering"] }))
            .toBe("HaYeon, ChaeWon · funny, bickering");
    });

    it("uses what is there when members or keywords are missing", () => {
        expect(highlightTitle({ description: "", members: [hayeon], keywords: [] })).toBe("HaYeon");
        expect(highlightTitle({ description: null, members: [], keywords: ["funny"] })).toBe("funny");
    });

    it("falls back to a plain name when nothing is set", () => {
        expect(highlightTitle({ description: null, members: [], keywords: [] })).toBe("Highlight");
    });
});

describe("followMembersAndKeywords", () => {
    it("fills an empty description with the name of the members and keywords", () => {
        expect(followMembersAndKeywords("", "", "HaYeon")).toBe("HaYeon");
    });

    it("follows the members and keywords while the description is still their name", () => {
        expect(followMembersAndKeywords("HaYeon", "HaYeon", "HaYeon · funny")).toBe("HaYeon · funny");
        expect(followMembersAndKeywords("HaYeon", "HaYeon", "")).toBe("");
    });

    it("keeps a description the user typed", () => {
        expect(followMembersAndKeywords("Snack fight", "HaYeon", "HaYeon · funny")).toBe("Snack fight");
    });
});

describe("formatHighlightTime", () => {
    it("shows start and end of a scene", () => {
        expect(formatHighlightTime({ positionSeconds: 565, endSeconds: 590 })).toBe("09:25–09:50");
    });

    it("shows only the start of a highlight without an end", () => {
        expect(formatHighlightTime({ positionSeconds: 565, endSeconds: null })).toBe("09:25");
    });
});

describe("onlyHighlightTitle", () => {
    it("offers the description of the only highlight", () => {
        expect(onlyHighlightTitle([{ description: " Dance break ", members: [hayeon], keywords: [] }])).toBe("Dance break");
    });

    it("offers members and keywords when the only highlight has no description", () => {
        expect(onlyHighlightTitle([{ description: null, members: [hayeon], keywords: ["funny"] }])).toBe("HaYeon · funny");
    });

    it("offers nothing without a name, without highlights, or with several", () => {
        const highlight = { description: "Dance break", members: [], keywords: [] };
        expect(onlyHighlightTitle([{ description: null, members: [], keywords: [] }])).toBe("");
        expect(onlyHighlightTitle([])).toBe("");
        expect(onlyHighlightTitle([highlight, highlight])).toBe("");
    });
});
