import { describe, expect, it } from "vitest";
import { BOTTOM_LEFT, clampPosition, parseStoredPosition, positionAfterDrag } from "./overlay-position";

// 1200px wide with a 600px wide overlay: 600px of free width beside it.
const room = { areaWidth: 1200, areaHeight: 600, overlayWidth: 600, overlayHeight: 200 };
const notMeasured = { areaWidth: 0, areaHeight: 0, overlayWidth: 0, overlayHeight: 0 };

describe("positionAfterDrag", () => {
    it("moves up when dragged up and down when dragged down", () => {
        expect(positionAfterDrag({ x: 0, y: 0 }, 0, -150, room).y).toBe(0.25);
        expect(positionAfterDrag({ x: 0, y: 0.25 }, 0, 60, room).y).toBeCloseTo(0.15);
    });

    it("moves right and left by a share of the free width", () => {
        expect(positionAfterDrag({ x: 0, y: 0 }, 300, 0, room).x).toBe(0.5);
        expect(positionAfterDrag({ x: 0.5, y: 0 }, -150, 0, room).x).toBe(0.25);
    });

    it("moves both ways at once", () => {
        expect(positionAfterDrag({ x: 0, y: 0 }, 300, -150, room)).toEqual({ x: 0.5, y: 0.25 });
    });

    it("stops at the bottom and where the overlay's top reaches the player's top", () => {
        expect(positionAfterDrag({ x: 0, y: 0.1 }, 0, 300, room).y).toBe(0);
        // 600px of room, 200px of overlay: at most 400px, two thirds, above the bottom.
        expect(positionAfterDrag({ x: 0, y: 0.1 }, 0, -1000, room).y).toBeCloseTo(2 / 3);
    });

    it("stops at the left and the right edge of the player", () => {
        expect(positionAfterDrag({ x: 0.5, y: 0 }, -1000, 0, room).x).toBe(0);
        expect(positionAfterDrag({ x: 0.5, y: 0 }, 1000, 0, room).x).toBe(1);
    });

    it("does not move sideways when the overlay is as wide as the player", () => {
        expect(positionAfterDrag({ x: 0.4, y: 0 }, 200, 0, { ...room, overlayWidth: 1200 }).x).toBe(0.4);
    });

    it("keeps the position while the room is not measured yet", () => {
        expect(positionAfterDrag({ x: 0.2, y: 0.3 }, 100, -100, notMeasured)).toEqual({ x: 0.2, y: 0.3 });
    });
});

describe("clampPosition", () => {
    it("stays at the bottom when the overlay fills the whole room", () => {
        expect(clampPosition({ x: 0, y: 0.5 }, { ...room, overlayHeight: 600 }).y).toBe(0);
    });

    it("keeps a saved position inside the player without a measured room", () => {
        expect(clampPosition({ x: 1.4, y: 1.4 }, notMeasured)).toEqual({ x: 1, y: 1 });
        expect(clampPosition({ x: -1, y: -1 }, notMeasured)).toEqual({ x: 0, y: 0 });
    });
});

describe("parseStoredPosition", () => {
    it("reads a position with both shares", () => {
        expect(parseStoredPosition({ x: 0.7, y: 0.2 })).toEqual({ x: 0.7, y: 0.2 });
    });

    it("keeps the height an older version stored, at the left", () => {
        expect(parseStoredPosition(0.4)).toEqual({ x: 0, y: 0.4 });
    });

    it("starts at the bottom left without a valid stored position", () => {
        expect(parseStoredPosition(undefined)).toEqual(BOTTOM_LEFT);
        expect(parseStoredPosition(7)).toEqual(BOTTOM_LEFT);
        expect(parseStoredPosition({ x: 2, y: 0 })).toEqual(BOTTOM_LEFT);
        expect(parseStoredPosition({ x: "left", y: 0 })).toEqual(BOTTOM_LEFT);
    });
});
