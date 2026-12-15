/**
 * Which part of a picture a round avatar shows, as CSS `object-position` in percent:
 * 0 = left/top edge, 100 = right/bottom edge. The backend stores it per member.
 */
export type ImageFocus = { x: number; y: number };

export const DEFAULT_IMAGE_FOCUS: ImageFocus = { x: 50, y: 25 };

/** Share of the width and height (0 to 1) that a square avatar shows of a picture. */
function visibleShare(width: number, height: number) {
    const side = Math.min(width, height);
    return { x: side / width, y: side / height };
}

/**
 * object-position for one axis that puts the clicked point (0 to 1) in the middle of the avatar.
 * object-position does not mean "this point is the centre", so the visible share is taken out first.
 */
function axisFocus(clicked: number, visible: number): number {
    if (visible >= 1) {
        // The whole axis is visible, so there is nothing to move.
        return 50;
    }
    const position = (clicked - visible / 2) / (1 - visible);
    const clamped = Math.min(1, Math.max(0, position));
    return Math.round(clamped * 100);
}

/** Focus for a click at (clickedX, clickedY), given as share (0 to 1) of the picture's width and height. */
export function focusFromClick(clickedX: number, clickedY: number, width: number, height: number): ImageFocus {
    const visible = visibleShare(width, height);
    return { x: axisFocus(clickedX, visible.x), y: axisFocus(clickedY, visible.y) };
}

/** Where the avatar's circle lies on the whole picture, in percent of its width and height. */
export function focusCircle(focus: ImageFocus, width: number, height: number) {
    const visible = visibleShare(width, height);
    return {
        left: (focus.x / 100) * (1 - visible.x) * 100,
        top: (focus.y / 100) * (1 - visible.y) * 100,
        width: visible.x * 100,
        height: visible.y * 100,
    };
}

/** Moves the focus by a step, e.g. with the arrow keys, and keeps it between 0 and 100. */
export function moveFocus(focus: ImageFocus, stepX: number, stepY: number): ImageFocus {
    return {
        x: Math.min(100, Math.max(0, focus.x + stepX)),
        y: Math.min(100, Math.max(0, focus.y + stepY)),
    };
}
