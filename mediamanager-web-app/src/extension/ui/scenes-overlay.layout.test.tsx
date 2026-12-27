// Loads the real styles, so the overlay's place in the player can be measured.
import "@/index.css";
import type { ReactElement } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { userEvent as browserUserEvent } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { createApi } from "../lib/api";
import type { DraftStore } from "../lib/storage";
import { createArtist, createFakeBackend, createVideo } from "../testing/fake-backend";
import type { Player } from "./player";
import { ScenesOverlay } from "./scenes-overlay";
import type { OverlayPosition } from "../lib/overlay-position";
import { createOverlayQueryClient } from "../lib/query-client";
import { renderWithQueryClient } from "@/testing/render-with-query-client";

/** Renders with the overlay's own query setup (overlay-app.tsx): no retries, no reload on its own. */
function renderOverlay(ui: ReactElement) {
    return renderWithQueryClient(ui, createOverlayQueryClient());
}

const ROOM_HEIGHT = 600;
// Wider than the overlay may get, like the player on a large screen.
const ROOM_WIDTH = 1200;

const player: Player = {
    currentTime: () => 0,
    duration: () => 600,
    play: () => {},
    playRange: () => {},
    resumeRange: () => {},
    pause: () => {},
    isPaused: () => true,
    subscribe: () => () => {},
    showRanges: () => {},
    captureFrame: () => null,
    framesBlocked: () => false,
};

const store: DraftStore = {
    load: async () => ({ scenes: [], memberIds: null }),
    save: async () => {},
};

/** The overlay in a room like the player's: a column that puts it at the bottom left (content.tsx). */
function renderInRoom(
    position: OverlayPosition,
    onPositionChange: (position: OverlayPosition) => void = () => {},
    solid = false,
    videos = [createVideo({ artistId: 1, artistName: "tripleS" })],
) {
    const backend = createFakeBackend({
        videos,
        artists: [createArtist(1, "tripleS", [{ id: 1, name: "ChaeWon" }])],
        keywords: [],
    });
    renderOverlay(
        <div data-testid="room" className="flex flex-col items-start justify-end" style={{ height: ROOM_HEIGHT, width: ROOM_WIDTH }}>
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(backend.transport)}
                store={store}
                player={player}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
                position={position}
                onPositionChange={onPositionChange}
                solid={solid}
            />
        </div>,
    );
}

function distanceFromBottom(): number {
    const room = screen.getByTestId("room").getBoundingClientRect();
    const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
    return room.bottom - overlay.bottom;
}

describe("ScenesOverlay position", () => {
    it("sits at the bottom until it is moved", async () => {
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        expect(distanceFromBottom()).toBe(0);
    });

    it("sits as far up as it was moved", async () => {
        renderInRoom({ x: 0, y: 0.5 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        expect(distanceFromBottom()).toBeCloseTo(ROOM_HEIGHT / 2, 0);
    });

    it("moves up by itself when an opened panel needs the room, and never leaves the player", async () => {
        const user = userEvent.setup();
        renderInRoom({ x: 0, y: 0.95 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        await user.click(screen.getByRole("button", { name: "Video" }));

        const room = screen.getByTestId("room").getBoundingClientRect();
        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        expect(overlay.top).toBeGreaterThanOrEqual(room.top);
    });

    it("stays narrower than a wide player, at its left, with grip, solid background and close at the right", async () => {
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        const room = screen.getByTestId("room").getBoundingClientRect();
        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        const grip = screen.getByRole("button", { name: "Move Mediamanager" }).getBoundingClientRect();
        const close = screen.getByRole("button", { name: "Close Mediamanager" }).getBoundingClientRect();
        expect(overlay.width).toBe(624);
        expect(overlay.left).toBe(room.left);
        const solid = screen.getByRole("button", { name: "Solid background" }).getBoundingClientRect();
        // Grip, solid background, close: next to each other at the right.
        expect(grip.right).toBeLessThan(solid.left);
        expect(solid.right).toBeLessThan(close.left);
        expect(close.left - grip.right).toBeLessThanOrEqual(8 + solid.width + 8);
        expect(grip.top).toBe(close.top);
        expect(solid.top).toBe(close.top);
    });

    it("starts and ends the header and both panels at the same distance from the edges", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
            keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
        };
        renderInRoom({ x: 0, y: 0 }, () => {}, false, [createVideo({ artistId: 1, artistName: "tripleS", highlights: [highlight] })]);
        await user.click(await screen.findByRole("button", { name: "Highlights (1)" }));

        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        const fromLeft = (element: Element) => element.getBoundingClientRect().left - overlay.left;
        const fromRight = (element: Element) => overlay.right - element.getBoundingClientRect().right;
        // The icon itself: its button is wider, but shows no edge.
        const iconOf = (name: string) => screen.getByRole("button", { name }).querySelector("svg")!;

        const left = fromLeft(screen.getByText("09:25–09:50"));
        expect(fromRight(iconOf("Close Mediamanager"))).toBeCloseTo(left, 0);
        expect(fromRight(iconOf("Delete highlight 09:25–09:50"))).toBeCloseTo(left, 0);

        await user.click(screen.getByRole("button", { name: "Video" }));
        expect(fromLeft(screen.getByRole("button", { name: /^Members/ }))).toBeCloseTo(left, 0);
        expect(fromRight(screen.getByRole("button", { name: "Save video" }))).toBeCloseTo(left, 0);
    });

    it("puts Video and Highlights in the middle of the header", async () => {
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        const video = screen.getByRole("button", { name: "Video" }).getBoundingClientRect();
        const highlights = screen.getByRole("button", { name: "Highlights (0)" }).getBoundingClientRect();
        const middle = (video.left + highlights.right) / 2;
        expect(middle).toBeCloseTo(overlay.left + overlay.width / 2, 0);
    });

    it("keeps the header in one row, also with the badge of a new video", async () => {
        renderInRoom({ x: 0, y: 0 }, () => {}, false, []);
        await screen.findByText("Not saved yet");

        const logo = screen.getByRole("heading", { name: "Mediamanager" }).getBoundingClientRect();
        const highlights = screen.getByRole("button", { name: /^Highlights/ }).getBoundingClientRect();
        const badge = screen.getByText("Not saved yet");
        expect(highlights.top + highlights.height / 2).toBeCloseTo(logo.top + logo.height / 2, 0);
        // The badge's text is not cut off.
        expect(badge.scrollWidth).toBeLessThanOrEqual(badge.clientWidth);
    });

    it("keeps the text on a chosen rating and on the main button sharp while see-through", async () => {
        const user = userEvent.setup();
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });
        await user.click(screen.getByRole("button", { name: "Video" }));
        const panel = screen.getByRole("group", { name: "Video details" });
        await user.click(within(panel).getByRole("button", { name: /^Rating/ }));
        await user.click(within(panel).getByRole("radio", { name: "9" }));
        // Like leaving the overlay: no focus keeps it solid, so its text gets the shadow.
        (document.activeElement as HTMLElement).blur();
        const section = screen.getByRole("region", { name: "Mediamanager" });
        expect(getComputedStyle(section).textShadow).not.toBe("none");

        // The dark shadow that keeps light text readable over the video would blur dark text on a fill.
        expect(getComputedStyle(within(panel).getByRole("radio", { name: "9" })).textShadow).toBe("none");
        expect(getComputedStyle(within(panel).getByRole("button", { name: /^Save/ })).textShadow).toBe("none");
    });

    it("shows every video detail and the save button in one row", async () => {
        const user = userEvent.setup();
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });
        await user.click(screen.getByRole("button", { name: "Video" }));
        const panel = screen.getByRole("group", { name: "Video details" });
        // The longest label of the save button.
        await user.click(within(panel).getByRole("button", { name: /^Status/ }));
        await user.click(within(panel).getByRole("button", { name: "Watched" }));

        const members = within(panel).getByRole("button", { name: /^Members/ }).getBoundingClientRect();
        const save = within(panel).getByRole("button", { name: "Save video" }).getBoundingClientRect();
        expect(save.top).toBe(members.top);
    });

    it("keeps its height when the user moves between the video's details", async () => {
        const user = userEvent.setup();
        // A long description is the highest detail; the others are a line or two.
        const description = Array.from({ length: 4 }, (_, line) => `Line ${line}`).join("\n");
        renderInRoom({ x: 0, y: 0 }, undefined, false, [createVideo({ artistId: 1, artistName: "tripleS", description })]);
        await user.click(await screen.findByRole("button", { name: "Video" }));
        const panel = screen.getByRole("group", { name: "Video details" });
        const overlayHeight = () => screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect().height;
        const height = overlayHeight();

        for (const name of [/^Status/, /^Rating/, /^Keywords/, /^Description/, /^Members/]) {
            await user.click(within(panel).getByRole("button", { name }));
            expect(overlayHeight()).toBe(height);
            // Only the opened detail is there, also right after the click.
            expect(within(panel).queryAllByRole("textbox", { name: "Description" })).toHaveLength(String(name).includes("Description") ? 1 : 0);
            const chip = within(panel).getByText("To-Watch");
            expect(getComputedStyle(chip).visibility).toBe(String(name).includes("Status") ? "visible" : "hidden");
        }

        // With all details closed, only the row of buttons is left.
        await user.click(within(panel).getByRole("button", { name: /^Members/ }));
        expect(overlayHeight()).toBeLessThan(height);
    });

    it("ends the description field on the right where the save button ends", async () => {
        const user = userEvent.setup();
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });
        await user.click(screen.getByRole("button", { name: "Video" }));
        const panel = screen.getByRole("group", { name: "Video details" });
        await user.click(within(panel).getByRole("button", { name: /^Description/ }));

        // The border belongs to the group around the text field.
        const field = within(panel).getByRole("textbox", { name: "Description" }).parentElement!;
        const description = field.getBoundingClientRect();
        const save = within(panel).getByRole("button", { name: "Save video" }).getBoundingClientRect();
        expect(Math.abs(description.right - save.right)).toBeLessThan(1);
    });

    it("shows the button for the current time left of a highlight's start and end", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
            keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
        };
        renderInRoom({ x: 0, y: 0 }, undefined, false, [createVideo({ artistId: 1, artistName: "tripleS", highlights: [highlight] })]);
        await user.click(await screen.findByRole("button", { name: "Highlights (1)" }));
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));

        for (const name of ["Start", "End"]) {
            const clock = screen.getByRole("button", { name: `Set ${name.toLowerCase()} to current time` }).getBoundingClientRect();
            const time = screen.getByRole("textbox", { name }).getBoundingClientRect();
            expect(clock.right).toBeLessThanOrEqual(time.left);
        }
    });

    it("moves up when the grip is dragged up and remembers the place", async () => {
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });
        const { x, y } = grip.getBoundingClientRect();

        const user = userEvent.setup();
        await user.pointer([
            { keys: "[MouseLeft>]", target: grip, coords: { clientX: x + 4, clientY: y + 4 } },
            { target: grip, coords: { clientX: x + 4, clientY: y + 4 - 150 } },
            { keys: "[/MouseLeft]", target: grip, coords: { clientX: x + 4, clientY: y + 4 - 150 } },
        ]);

        expect(changes).toHaveLength(1);
        expect(changes[0].y).toBeCloseTo(150 / ROOM_HEIGHT, 2);
        expect(changes[0].x).toBe(0);
    });

    it("moves when the header is dragged on a free spot, like a window's title bar", async () => {
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const title = screen.getByRole("heading", { name: "Mediamanager" });
        const { x, y } = title.getBoundingClientRect();

        const user = userEvent.setup();
        await user.pointer([
            { keys: "[MouseLeft>]", target: title, coords: { clientX: x + 4, clientY: y + 4 } },
            { target: title, coords: { clientX: x + 4, clientY: y + 4 - 120 } },
            { keys: "[/MouseLeft]", target: title, coords: { clientX: x + 4, clientY: y + 4 - 120 } },
        ]);

        expect(changes).toHaveLength(1);
        expect(changes[0].y).toBeCloseTo(120 / ROOM_HEIGHT, 2);
    });

    it("shows lucide's hand as a sharp cursor on the header and the grip, closed while moving", async () => {
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });
        const header = screen.getByRole("heading", { name: "Mediamanager" }).closest("header") as HTMLElement;
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });

        // An SVG image instead of the system bitmap, with the system cursor as fallback.
        expect(getComputedStyle(header).cursor).toMatch(/data:image\/svg\+xml.*, grab$/);
        expect(getComputedStyle(grip).cursor).toMatch(/, grab$/);

        const title = screen.getByRole("heading", { name: "Mediamanager" });
        const { x, y } = title.getBoundingClientRect();
        const user = userEvent.setup();
        await user.pointer({ keys: "[MouseLeft>]", target: title, coords: { clientX: x + 4, clientY: y + 4 } });
        expect(getComputedStyle(header).cursor).toMatch(/, grabbing$/);
        await user.pointer({ keys: "[/MouseLeft]", target: title, coords: { clientX: x + 4, clientY: y + 4 } });
        expect(getComputedStyle(header).cursor).toMatch(/, grab$/);
    });

    it("keeps the header's buttons as buttons: a click opens the panel and moves nothing", async () => {
        const user = userEvent.setup();
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0.2 }, (position) => changes.push(position));
        const video = await screen.findByRole("button", { name: "Video" });

        await user.click(video);

        expect(video).toHaveAttribute("aria-expanded", "true");
        expect(changes).toEqual([]);
    });

    it("goes back to the bottom on a double click on the header", async () => {
        const user = userEvent.setup();
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0.4 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });

        await user.dblClick(screen.getByRole("heading", { name: "Mediamanager" }));

        expect(changes).toEqual([{ x: 0, y: 0 }]);
    });

    it("moves with the arrow keys and goes back to the bottom on a double click", async () => {
        const user = userEvent.setup();
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0.2 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });

        grip.focus();
        await user.keyboard("{ArrowUp}");
        await user.keyboard("{ArrowDown}");
        await user.dblClick(grip);

        expect(changes[0].y).toBeCloseTo(0.25);
        expect(changes[1].y).toBeCloseTo(0.15);
        expect(changes.at(-1)).toEqual({ x: 0, y: 0 });
    });

    it("moves sideways by a share of the free width when dragged right", async () => {
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0, y: 0 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const title = screen.getByRole("heading", { name: "Mediamanager" });
        const { x, y } = title.getBoundingClientRect();
        const freeWidth = ROOM_WIDTH - screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect().width;

        const user = userEvent.setup();
        await user.pointer([
            { keys: "[MouseLeft>]", target: title, coords: { clientX: x + 4, clientY: y + 4 } },
            { target: title, coords: { clientX: x + 4 + 144, clientY: y + 4 } },
            { keys: "[/MouseLeft]", target: title, coords: { clientX: x + 4 + 144, clientY: y + 4 } },
        ]);

        expect(changes).toHaveLength(1);
        expect(changes[0].x).toBeCloseTo(144 / freeWidth, 2);
        expect(changes[0].y).toBe(0);
    });

    it("sits at its share of the free width and never leaves the player on the right", async () => {
        renderInRoom({ x: 1, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        const room = screen.getByTestId("room").getBoundingClientRect();
        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        expect(overlay.right).toBeCloseTo(room.right, 0);
    });

    it("stops at the right edge when dragged past it", async () => {
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0.5, y: 0 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const title = screen.getByRole("heading", { name: "Mediamanager" });
        const { x, y } = title.getBoundingClientRect();

        const user = userEvent.setup();
        await user.pointer([
            { keys: "[MouseLeft>]", target: title, coords: { clientX: x + 4, clientY: y + 4 } },
            { target: title, coords: { clientX: x + 4 + 2000, clientY: y + 4 } },
            { keys: "[/MouseLeft]", target: title, coords: { clientX: x + 4 + 2000, clientY: y + 4 } },
        ]);

        expect(changes[0].x).toBe(1);
    });

    it("moves sideways with the arrow keys and goes back to the bottom left on a double click", async () => {
        const user = userEvent.setup();
        const changes: OverlayPosition[] = [];
        renderInRoom({ x: 0.5, y: 0.4 }, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlights (0)" });
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });

        grip.focus();
        await user.keyboard("{ArrowRight}");
        await user.keyboard("{ArrowLeft}");
        await user.dblClick(screen.getByRole("heading", { name: "Mediamanager" }));

        expect(changes[0].x).toBeCloseTo(0.55);
        expect(changes[1].x).toBeCloseTo(0.45);
        expect(changes.at(-1)).toEqual({ x: 0, y: 0 });
    });
});

/** The alpha of a background, by default the overlay's: 1 is solid, 0 fully see-through. */
function backgroundAlpha(element: Element = screen.getByRole("region", { name: "Mediamanager" })): number {
    const color = getComputedStyle(element).backgroundColor;
    const alpha = /\/\s*([\d.]+)\)$/.exec(color) ?? /rgba\([^)]*,\s*([\d.]+)\)$/.exec(color);
    if (!alpha) {
        return 1;
    }
    return Number(alpha[1]);
}

describe("ScenesOverlay background", () => {
    it("is see-through while the mouse is elsewhere, so subtitles stay visible", async () => {
        renderInRoom({ x: 0, y: 0 });
        await screen.findByRole("button", { name: "Highlights (0)" });

        expect(backgroundAlpha()).toBeLessThan(0.5);
    });

    it("turns solid under the mouse and see-through again when it leaves", async () => {
        renderInRoom({ x: 0, y: 0 });
        const toggle = await screen.findByRole("button", { name: "Highlights (0)" });

        // The real browser mouse, because only it triggers the CSS :hover state.
        await browserUserEvent.hover(toggle);
        await expect.poll(() => backgroundAlpha()).toBeGreaterThan(0.9);
        await browserUserEvent.hover(screen.getByTestId("room"), { position: { x: ROOM_WIDTH - 5, y: 5 } });
        await expect.poll(() => backgroundAlpha()).toBeLessThan(0.5);
    });

    it("shows the gray behind what is open or edited only while solid", async () => {
        const user = userEvent.setup();
        const highlight = {
            id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
            keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
        };
        renderInRoom({ x: 0, y: 0 }, undefined, false, [createVideo({ artistId: 1, artistName: "tripleS", highlights: [highlight] })]);

        /** Checks the element with the real mouse on the overlay, then beside it. */
        async function expectGrayOnlyWhileSolid(element: Element) {
            (document.activeElement as HTMLElement).blur();
            await browserUserEvent.hover(screen.getByRole("heading", { name: "Mediamanager" }));
            await expect.poll(() => backgroundAlpha(element)).toBeGreaterThan(0.4);
            await browserUserEvent.hover(screen.getByTestId("room"), { position: { x: ROOM_WIDTH - 5, y: 5 } });
            await expect.poll(() => backgroundAlpha(element)).toBe(0);
        }

        await user.click(await screen.findByRole("button", { name: "Video" }));
        await expectGrayOnlyWhileSolid(screen.getByRole("button", { name: "Video" }));
        await expectGrayOnlyWhileSolid(screen.getByRole("button", { name: /^Members/ }));

        await user.click(screen.getByRole("button", { name: "Highlights (1)" }));
        await user.click(screen.getByRole("button", { name: "Edit highlight 09:25–09:50" }));
        await expectGrayOnlyWhileSolid(screen.getByRole("button", { name: "Highlights (1)" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await expectGrayOnlyWhileSolid(editor);
    });

    it("stays solid while the user types in it", async () => {
        const user = userEvent.setup();
        renderInRoom({ x: 0, y: 0 });
        await user.click(await screen.findByRole("button", { name: "Video" }));
        await user.click(screen.getByRole("button", { name: /^Description/ }));
        await user.type(screen.getByRole("textbox", { name: "Description" }), "x");

        await browserUserEvent.hover(screen.getByTestId("room"), { position: { x: ROOM_WIDTH - 5, y: 5 } });
        await expect.poll(() => backgroundAlpha()).toBeGreaterThan(0.9);
    });

    it("stays solid when the user chose so", async () => {
        renderInRoom({ x: 0, y: 0 }, () => {}, true);
        await screen.findByRole("button", { name: "Highlights (0)" });

        expect(backgroundAlpha()).toBeGreaterThan(0.9);
    });
});
