import { describe, expect, it } from "vitest";
import { rangePosition } from "./player";

describe("rangePosition", () => {
    it("places a scene in percent of the video's length", () => {
        expect(rangePosition({ start: 300, end: 600, saved: false }, 1200)).toEqual({ left: 25, width: 25 });
    });

    it("draws an open scene as a line at its start", () => {
        expect(rangePosition({ start: 600, end: null, saved: false }, 1200)).toEqual({ left: 50, width: 0 });
    });

    it("draws nothing while the length is unknown", () => {
        expect(rangePosition({ start: 600, end: 700, saved: true }, Number.NaN)).toBeNull();
    });
});
