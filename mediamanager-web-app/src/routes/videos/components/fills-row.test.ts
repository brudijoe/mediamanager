import { describe, expect, test } from "vitest";
import { fillsRow } from "./fills-row";

describe("fillsRow", () => {
    test.for([
        { counts: [1], wide: [true] },
        { counts: [1, 1], wide: [false, false] },
        { counts: [1, 1, 1], wide: [false, false, true] },
        { counts: [2, 1], wide: [true, true] },
        { counts: [1, 2, 1, 1], wide: [true, true, false, false] },
    ])("leaves no gap for $counts", ({ counts, wide }) => {
        expect(fillsRow(counts)).toEqual(wide);
    });
});
