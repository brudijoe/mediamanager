import { describe, expect, it } from "vitest";
import { focusCircle, focusFromClick, moveFocus } from "./image-focus";

describe("focusFromClick", () => {
    it("puts a click on the face of a portrait into the middle of the avatar", () => {
        // 600 × 900: the avatar shows the full width and two thirds of the height.
        expect(focusFromClick(0.5, 0.5, 600, 900)).toEqual({ x: 50, y: 50 });
        expect(focusFromClick(0.5, 0.25, 600, 900)).toEqual({ x: 50, y: 0 });
        expect(focusFromClick(0.5, 0.4, 600, 900)).toEqual({ x: 50, y: 20 });
    });

    it("stops at the edges of the picture", () => {
        expect(focusFromClick(0.5, 0.01, 600, 900).y).toBe(0);
        expect(focusFromClick(0.5, 0.99, 600, 900).y).toBe(100);
    });

    it("moves only sideways in a landscape picture", () => {
        expect(focusFromClick(0.25, 0.9, 1000, 500)).toEqual({ x: 0, y: 50 });
        expect(focusFromClick(0.6, 0.1, 1000, 500)).toEqual({ x: 70, y: 50 });
    });
});

describe("focusCircle", () => {
    it("places the circle where the avatar looks", () => {
        expect(focusCircle({ x: 50, y: 0 }, 600, 900)).toEqual({ left: 0, top: 0, width: 100, height: (600 / 900) * 100 });
        expect(focusCircle({ x: 50, y: 100 }, 600, 900).top).toBeCloseTo((1 / 3) * 100);
    });

    it("matches the click that set the focus", () => {
        const focus = focusFromClick(0.5, 0.4, 600, 900);
        const circle = focusCircle(focus, 600, 900);
        // Middle of the circle = clicked point (40 % of the height).
        expect(circle.top + circle.height / 2).toBeCloseTo(40);
    });
});

describe("moveFocus", () => {
    it("moves by the step and stays between 0 and 100", () => {
        expect(moveFocus({ x: 50, y: 25 }, 0, -5)).toEqual({ x: 50, y: 20 });
        expect(moveFocus({ x: 98, y: 2 }, 5, -5)).toEqual({ x: 100, y: 0 });
    });
});
