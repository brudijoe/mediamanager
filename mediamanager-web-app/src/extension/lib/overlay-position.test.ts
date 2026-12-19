import { describe, expect, it } from "vitest";
import { clampPosition, positionAfterDrag } from "./overlay-position";

const room = { areaHeight: 600, overlayHeight: 200 };

describe("positionAfterDrag", () => {
    it("moves up when dragged up and down when dragged down", () => {
        expect(positionAfterDrag(0, -150, room)).toBe(0.25);
        expect(positionAfterDrag(0.25, 60, room)).toBeCloseTo(0.15);
    });

    it("stops at the bottom and where the overlay's top reaches the player's top", () => {
        expect(positionAfterDrag(0.1, 300, room)).toBe(0);
        // 600px of room, 200px of overlay: at most 400px, two thirds, above the bottom.
        expect(positionAfterDrag(0.1, -1000, room)).toBeCloseTo(2 / 3);
    });

    it("keeps the position while the room is not measured yet", () => {
        expect(positionAfterDrag(0.3, -100, { areaHeight: 0, overlayHeight: 0 })).toBe(0.3);
    });
});

describe("clampPosition", () => {
    it("stays at the bottom when the overlay fills the whole room", () => {
        expect(clampPosition(0.5, { areaHeight: 600, overlayHeight: 600 })).toBe(0);
    });

    it("keeps a saved position between bottom and top without a measured room", () => {
        expect(clampPosition(1.4, { areaHeight: 0, overlayHeight: 0 })).toBe(1);
        expect(clampPosition(-1, { areaHeight: 0, overlayHeight: 0 })).toBe(0);
    });
});
