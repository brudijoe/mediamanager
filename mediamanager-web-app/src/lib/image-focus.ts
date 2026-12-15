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

// Moves one axis so the circle follows a drag of `moved` (share of the picture's size).
function axisDrag(start: number, moved: number, visible: number): number {
    if (visible >= 1) {
        return start;
    }
    const position = start + (moved / (1 - visible)) * 100;
    return Math.round(Math.min(100, Math.max(0, position)));
}

/**
 * Focus after dragging the circle on the whole picture by (movedX, movedY),
 * given as share (0 to 1) of the shown picture's width and height.
 */
export function dragCircle(start: ImageFocus, movedX: number, movedY: number, width: number, height: number): ImageFocus {
    const visible = visibleShare(width, height);
    return { x: axisDrag(start.x, movedX, visible.x), y: axisDrag(start.y, movedY, visible.y) };
}

/**
 * Focus after dragging the picture inside the round avatar by (movedX, movedY),
 * given as share of the avatar's size. The picture moves with the pointer, so the
 * avatar looks the other way, like moving a photo behind a round frame.
 */
export function dragInAvatar(start: ImageFocus, movedX: number, movedY: number, width: number, height: number): ImageFocus {
    const visible = visibleShare(width, height);
    return dragCircle(start, -movedX * visible.x, -movedY * visible.y, width, height);
}

/** True when the point (share of the picture's width and height) lies inside the avatar's circle. */
export function isInsideCircle(focus: ImageFocus, pointX: number, pointY: number, width: number, height: number): boolean {
    const circle = focusCircle(focus, width, height);
    const radius = circle.width / 2;
    // Pixels of the real picture, so the circle stays round in the comparison.
    const centerX = ((circle.left + radius) / 100) * width;
    const centerY = ((circle.top + circle.height / 2) / 100) * height;
    const distance = Math.hypot(pointX * width - centerX, pointY * height - centerY);
    return distance <= (radius / 100) * width;
}
