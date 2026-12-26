import { tagGroupInfo } from "@/lib/tag-groups";
import { describe, expect, it } from "vitest";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { defaultTagSort, nextTagSort, sortTags, type RatedTag } from "./tag-sort";

const defaultSort = defaultTagSort(tagGroupInfo("artists"));

const keywords: RatedTag[] = [
    { ...makeKeyword({ id: 1, name: "cool", videoCount: 1, highlightCount: 0 }), rating: null },
    { ...makeKeyword({ id: 2, name: "dramatic", videoCount: 3, highlightCount: 5 }), rating: 7 },
    { ...makeKeyword({ id: 3, name: "funny", videoCount: 91, highlightCount: 7 }), rating: 8.5 },
    { ...makeKeyword({ id: 4, name: "sad", videoCount: 3, highlightCount: 1 }), rating: null },
];

function names(sorted: typeof keywords) {
    return sorted.map((keyword) => keyword.name);
}

describe("sortTags", () => {
    it("starts with the most used keywords", () => {
        expect(names(sortTags(keywords, defaultSort))).toEqual(["funny", "dramatic", "sad", "cool"]);
    });

    it("starts moments with their highlights, the only count they have", () => {
        expect(defaultTagSort(tagGroupInfo("entertainment-highlights"))).toEqual({ column: "highlights", direction: "desc" });
    });

    it("sorts by highlights and by name in both directions", () => {
        expect(names(sortTags(keywords, { column: "highlights", direction: "desc" })))
            .toEqual(["funny", "dramatic", "sad", "cool"]);
        expect(names(sortTags(keywords, { column: "highlights", direction: "asc" })))
            .toEqual(["cool", "sad", "dramatic", "funny"]);
        expect(names(sortTags(keywords, { column: "name", direction: "asc" })))
            .toEqual(["cool", "dramatic", "funny", "sad"]);
    });

    it("keeps tags without a rating last in both directions", () => {
        expect(names(sortTags(keywords, { column: "rating", direction: "desc" }))).toEqual(["funny", "dramatic", "sad", "cool"]);
        expect(names(sortTags(keywords, { column: "rating", direction: "asc" }))).toEqual(["dramatic", "funny", "sad", "cool"]);
    });

    it("keeps equal values in usage order", () => {
        // dramatic and sad both have 3 videos; dramatic has more highlights.
        expect(names(sortTags(keywords, { column: "videos", direction: "asc" })))
            .toEqual(["cool", "dramatic", "sad", "funny"]);
    });
});

describe("nextTagSort", () => {
    it("flips the direction of the current column", () => {
        expect(nextTagSort({ column: "videos", direction: "desc" }, "videos"))
            .toEqual({ column: "videos", direction: "asc" });
        expect(nextTagSort({ column: "videos", direction: "asc" }, "videos"))
            .toEqual({ column: "videos", direction: "desc" });
    });

    it("starts counts high to low and names A to Z", () => {
        expect(nextTagSort(defaultSort, "highlights")).toEqual({ column: "highlights", direction: "desc" });
        expect(nextTagSort(defaultSort, "name")).toEqual({ column: "name", direction: "asc" });
    });
});
