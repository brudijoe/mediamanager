import { describe, expect, it } from "vitest";
import { toggleItem } from "./toggle-item";

describe("toggleItem", () => {
    it("adds a missing item and removes an existing one", () => {
        expect(toggleItem([1], 2)).toEqual([1, 2]);
        expect(toggleItem([1, 2], 1)).toEqual([2]);
    });
});
