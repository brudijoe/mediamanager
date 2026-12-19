// Loads the real styles, so the overlay's place in the player can be measured.
import "@/index.css";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createApi } from "../lib/api";
import type { DraftStore } from "../lib/storage";
import { createArtist, createFakeBackend, createVideo } from "../testing/fake-backend";
import type { Player } from "./player";
import { ScenesOverlay } from "./scenes-overlay";

const ROOM_HEIGHT = 600;
// Wider than the overlay may get, like the player on a large screen.
const ROOM_WIDTH = 1200;

const player: Player = {
    currentTime: () => 0,
    play: () => {},
    playRange: () => {},
    pause: () => {},
    isPaused: () => true,
    subscribe: () => () => {},
    showRanges: () => {},
};

const store: DraftStore = {
    load: async () => ({ scenes: [], memberIds: null }),
    save: async () => {},
};

/** The overlay in a room like the player's: a column that puts it at the bottom left (content.tsx). */
function renderInRoom(position: number, onPositionChange: (position: number) => void = () => {}) {
    const backend = createFakeBackend({
        videos: [createVideo({ artistId: 1, artistName: "tripleS" })],
        artists: [createArtist(1, "tripleS", [{ id: 1, name: "ChaeWon" }])],
        keywords: [],
    });
    render(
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
        renderInRoom(0);
        await screen.findByRole("button", { name: "Highlight details (0)" });

        expect(distanceFromBottom()).toBe(0);
    });

    it("sits as far up as it was moved", async () => {
        renderInRoom(0.5);
        await screen.findByRole("button", { name: "Highlight details (0)" });

        expect(distanceFromBottom()).toBeCloseTo(ROOM_HEIGHT / 2, 0);
    });

    it("moves up by itself when an opened panel needs the room, and never leaves the player", async () => {
        const user = userEvent.setup();
        renderInRoom(0.95);
        await screen.findByRole("button", { name: "Highlight details (0)" });

        await user.click(screen.getByRole("button", { name: "Video details" }));

        const room = screen.getByTestId("room").getBoundingClientRect();
        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        expect(overlay.top).toBeGreaterThanOrEqual(room.top);
    });

    it("stays narrower than a wide player, at its left, with the grip in the middle of its header", async () => {
        renderInRoom(0);
        await screen.findByRole("button", { name: "Highlight details (0)" });

        const room = screen.getByTestId("room").getBoundingClientRect();
        const overlay = screen.getByRole("region", { name: "Mediamanager" }).getBoundingClientRect();
        const grip = screen.getByRole("button", { name: "Move Mediamanager" }).getBoundingClientRect();
        expect(overlay.width).toBe(768);
        expect(overlay.left).toBe(room.left);
        expect(grip.left + grip.width / 2).toBeCloseTo(overlay.left + overlay.width / 2, 0);
    });

    it("shows every video detail and the save button in one row", async () => {
        const user = userEvent.setup();
        renderInRoom(0);
        await screen.findByText("Watching · tripleS");
        await user.click(screen.getByRole("button", { name: "Video details" }));
        const panel = screen.getByRole("group", { name: "Video details" });
        // The longest label of the save button.
        await user.click(within(panel).getByRole("button", { name: /^Status/ }));
        await user.click(within(panel).getByRole("button", { name: "Watched" }));

        const members = within(panel).getByRole("button", { name: /^Members/ }).getBoundingClientRect();
        const save = within(panel).getByRole("button", { name: "Save as watched" }).getBoundingClientRect();
        expect(save.top).toBe(members.top);
    });

    it("moves up when the grip is dragged up and remembers the place", async () => {
        const changes: number[] = [];
        renderInRoom(0, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlight details (0)" });
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });
        const { x, y } = grip.getBoundingClientRect();

        const user = userEvent.setup();
        await user.pointer([
            { keys: "[MouseLeft>]", target: grip, coords: { clientX: x + 4, clientY: y + 4 } },
            { target: grip, coords: { clientX: x + 4, clientY: y + 4 - 150 } },
            { keys: "[/MouseLeft]", target: grip, coords: { clientX: x + 4, clientY: y + 4 - 150 } },
        ]);

        expect(changes).toHaveLength(1);
        expect(changes[0]).toBeCloseTo(150 / ROOM_HEIGHT, 2);
    });

    it("moves with the arrow keys and goes back to the bottom on a double click", async () => {
        const user = userEvent.setup();
        const changes: number[] = [];
        renderInRoom(0.2, (position) => changes.push(position));
        await screen.findByRole("button", { name: "Highlight details (0)" });
        const grip = screen.getByRole("button", { name: "Move Mediamanager" });

        grip.focus();
        await user.keyboard("{ArrowUp}");
        await user.keyboard("{ArrowDown}");
        await user.dblClick(grip);

        expect(changes[0]).toBeCloseTo(0.25);
        expect(changes[1]).toBeCloseTo(0.15);
        expect(changes.at(-1)).toBe(0);
    });
});
