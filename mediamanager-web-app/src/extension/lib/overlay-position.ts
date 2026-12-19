/*
 * The overlay's position is how far it sits above its lowest place (right
 * above YouTube's controls), as a share of the room in the player: 0 is the
 * bottom, 0.5 halfway up. A share instead of pixels, so the place fits the
 * normal player, theater mode and fullscreen alike.
 */

/** The room the overlay moves in and how tall it is, in pixels. */
export type OverlayRoom = {
    areaHeight: number;
    overlayHeight: number;
};

/** Keeps the overlay inside the player: not below its lowest place, its top not above the player. */
export function clampPosition(position: number, { areaHeight, overlayHeight }: OverlayRoom): number {
    if (areaHeight <= 0) {
        return Math.min(Math.max(position, 0), 1);
    }
    const highest = Math.max(0, (areaHeight - overlayHeight) / areaHeight);
    return Math.min(Math.max(position, 0), highest);
}

/** The position after dragging the handle by deltaY pixels (negative is up). */
export function positionAfterDrag(start: number, deltaY: number, room: OverlayRoom): number {
    if (room.areaHeight <= 0) {
        return start;
    }
    return clampPosition(start - deltaY / room.areaHeight, room);
}
