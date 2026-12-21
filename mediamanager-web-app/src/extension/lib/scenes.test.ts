import { describe, expect, it } from "vitest";
import { endScene, startScene, sceneProblem, toHighlightInput, toggleItem, type Scene } from "./scenes";

function scene(overrides: Partial<Scene> = {}): Scene {
    return { id: "a", start: 565, end: 590, description: "", rating: null, memberIds: [], keywords: [], image: null, ...overrides };
}

const ids = () => "new";

describe("startScene and endScene", () => {
    it("starts a scene and ends it with the buttons", () => {
        const started = startScene([], 565.4, "data:image/webp;base64,AAAA", ids);

        expect(started).toEqual([scene({ id: "new", end: null, image: "data:image/webp;base64,AAAA" })]);
        expect(endScene(started, 590.9)).toEqual([scene({ id: "new", end: 590, image: "data:image/webp;base64,AAAA" })]);
    });

    it("moves the start of a scene that is still open, with the frame of the new start", () => {
        const open = scene({ end: null, image: "data:image/webp;base64,OLD" });

        expect(startScene([open], 570, "data:image/webp;base64,NEW", ids))
            .toEqual([scene({ start: 570, end: null, image: "data:image/webp;base64,NEW" })]);
    });

    it("starts a second scene once the first one has an end", () => {
        const scenes = startScene([scene()], 700, null, ids);

        expect(scenes).toHaveLength(2);
        expect(scenes[1]).toMatchObject({ start: 700, end: null });
    });

    it("ends nothing without an open scene or before its start", () => {
        expect(endScene([scene()], 700)).toEqual([scene()]);
        expect(endScene([scene({ end: null })], 560)).toEqual([scene({ end: null })]);
    });
});

describe("sceneProblem", () => {
    it("accepts a scene with an end after its start", () => {
        expect(sceneProblem(scene())).toBeNull();
    });

    it("asks for the end of an open scene", () => {
        expect(sceneProblem(scene({ end: null }))).toBe("Mark the end of the scene.");
    });

    it("rejects an end before the start", () => {
        expect(sceneProblem(scene({ end: 500 }))).toBe("The end must be after the start.");
    });
});

describe("toHighlightInput", () => {
    it("sends a blank description as none, so the app names the scene after members and keywords", () => {
        expect(toHighlightInput(scene({ description: "  ", memberIds: [4, 1], keywords: ["funny"] }))).toEqual({
            description: null,
            positionSeconds: 565,
            endSeconds: 590,
            rating: null,
            memberIds: [4, 1],
            keywords: ["funny"],
        });
    });

    it("sends the rating, and none for a draft kept from before ratings existed", () => {
        expect(toHighlightInput(scene({ rating: 9 })).rating).toBe(9);
        const oldDraft = { ...scene(), rating: undefined } as unknown as Scene;
        expect(toHighlightInput(oldDraft).rating).toBeNull();
    });

    it("trims the description", () => {
        expect(toHighlightInput(scene({ description: " x " })).description).toBe("x");
    });
});

describe("toggleItem", () => {
    it("adds a missing item and removes an existing one", () => {
        expect(toggleItem([1], 2)).toEqual([1, 2]);
        expect(toggleItem([1, 2], 1)).toEqual([2]);
    });
});
