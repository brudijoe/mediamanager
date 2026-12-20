/*
 * The overlay's position in the player, as shares instead of pixels, so the
 * place fits the normal player, theater mode and fullscreen alike:
 * - y: how far it sits above its lowest place (right above YouTube's
 *   controls), as a share of the room's height: 0 is the bottom, 0.5 halfway up.
 * - x: how far it sits right of the left edge, as a share of the free width
 *   beside it: 0 is the left edge, 1 the right edge. A share of the free width,
 *   so it can never leave the player on the right.
 */

export type OverlayPosition = {
    x: number;
    y: number;
};

/** Where the overlay starts, and where a double-click puts it back. */
export const BOTTOM_LEFT: OverlayPosition = { x: 0, y: 0 };

/** The room the overlay moves in and its own size, in pixels. */
export type OverlayRoom = {
    areaWidth: number;
    areaHeight: number;
    overlayWidth: number;
    overlayHeight: number;
};

function between(value: number, lowest: number, highest: number): number {
    return Math.min(Math.max(value, lowest), highest);
}

/** Keeps the overlay inside the player: not below its lowest place, its top not above the player, its sides inside. */
export function clampPosition(position: OverlayPosition, { areaHeight, overlayHeight }: OverlayRoom): OverlayPosition {
    const x = between(position.x, 0, 1);
    if (areaHeight <= 0) {
        return { x, y: between(position.y, 0, 1) };
    }
    const highest = Math.max(0, (areaHeight - overlayHeight) / areaHeight);
    return { x, y: between(position.y, 0, highest) };
}

/** The position after dragging by deltaX pixels (negative is left) and deltaY pixels (negative is up). */
export function positionAfterDrag(start: OverlayPosition, deltaX: number, deltaY: number, room: OverlayRoom): OverlayPosition {
    let x = start.x;
    const freeWidth = room.areaWidth - room.overlayWidth;
    // As wide as the player (or not measured yet): there is no room to the side.
    if (freeWidth > 0) {
        x = start.x + deltaX / freeWidth;
    }
    let y = start.y;
    if (room.areaHeight > 0) {
        y = start.y - deltaY / room.areaHeight;
    }
    return clampPosition({ x, y }, room);
}

/** Reads a stored position: an older version stored only the height as a number. */
export function parseStoredPosition(value: unknown): OverlayPosition {
    if (typeof value === "number" && value >= 0 && value <= 1) {
        return { x: 0, y: value };
    }
    if (typeof value !== "object" || value === null) {
        return BOTTOM_LEFT;
    }
    const { x, y } = value as Partial<OverlayPosition>;
    if (typeof x !== "number" || typeof y !== "number") {
        return BOTTOM_LEFT;
    }
    if (x < 0 || x > 1 || y < 0 || y > 1) {
        return BOTTOM_LEFT;
    }
    return { x, y };
}
