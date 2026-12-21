import { describe, expect, it } from "vitest";
import { frameCrop, rangePosition } from "./player";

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

describe("frameCrop", () => {
    it("keeps a 16:9 video whole", () => {
        expect(frameCrop(1920, 1080)).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
    });

    it("cuts the sides of a wider video", () => {
        expect(frameCrop(2560, 1080)).toEqual({ x: 320, y: 0, width: 1920, height: 1080 });
    });

    it("cuts top and bottom of a vertical video, so it fills the picture", () => {
        expect(frameCrop(1080, 1920)).toEqual({ x: 0, y: 656.25, width: 1080, height: 607.5 });
    });
});
