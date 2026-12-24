import type { KeywordDto } from "@/api/keywords";
import { describe, expect, it } from "vitest";
import { DEFAULT_KEYWORD_SORT, nextKeywordSort, sortKeywords } from "./keyword-sort";

const keywords: KeywordDto[] = [
    { id: 1, name: "cool", groups: ["artists"], videoCount: 1, highlightCount: 0 },
    { id: 2, name: "dramatic", groups: ["artists"], videoCount: 3, highlightCount: 5 },
    { id: 3, name: "funny", groups: ["artists"], videoCount: 91, highlightCount: 7 },
    { id: 4, name: "sad", groups: ["artists"], videoCount: 3, highlightCount: 1 },
];

function names(sorted: typeof keywords) {
    return sorted.map((keyword) => keyword.name);
}

describe("sortKeywords", () => {
    it("starts with the most used keywords", () => {
        expect(names(sortKeywords(keywords, DEFAULT_KEYWORD_SORT))).toEqual(["funny", "dramatic", "sad", "cool"]);
    });

    it("sorts by highlights and by name in both directions", () => {
        expect(names(sortKeywords(keywords, { column: "highlights", direction: "desc" })))
            .toEqual(["funny", "dramatic", "sad", "cool"]);
        expect(names(sortKeywords(keywords, { column: "highlights", direction: "asc" })))
            .toEqual(["cool", "sad", "dramatic", "funny"]);
        expect(names(sortKeywords(keywords, { column: "name", direction: "asc" })))
            .toEqual(["cool", "dramatic", "funny", "sad"]);
    });

    it("keeps equal values in usage order", () => {
        // dramatic and sad both have 3 videos; dramatic has more highlights.
        expect(names(sortKeywords(keywords, { column: "videos", direction: "asc" })))
            .toEqual(["cool", "dramatic", "sad", "funny"]);
    });
});

describe("nextKeywordSort", () => {
    it("flips the direction of the current column", () => {
        expect(nextKeywordSort({ column: "videos", direction: "desc" }, "videos"))
            .toEqual({ column: "videos", direction: "asc" });
        expect(nextKeywordSort({ column: "videos", direction: "asc" }, "videos"))
            .toEqual({ column: "videos", direction: "desc" });
    });

    it("starts counts high to low and names A to Z", () => {
        expect(nextKeywordSort(DEFAULT_KEYWORD_SORT, "highlights")).toEqual({ column: "highlights", direction: "desc" });
        expect(nextKeywordSort(DEFAULT_KEYWORD_SORT, "name")).toEqual({ column: "name", direction: "asc" });
    });
});
