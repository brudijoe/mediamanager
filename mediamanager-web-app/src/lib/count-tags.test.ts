import { describe, expect, it } from "vitest";
import { countTags } from "./count-tags";

describe("countTags", () => {
    it("counts each tag once per item, most frequent first, ties by name", () => {
        expect(countTags([["sad", "funny", "funny"], ["funny"], ["cute"], []])).toEqual([
            { name: "funny", count: 2 },
            { name: "cute", count: 1 },
            { name: "sad", count: 1 },
        ]);
    });
});
