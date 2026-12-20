// Chrome on Windows draws the system "grab" cursor as a small bitmap, which
// looked pixelated at 200 % scaling. These cursors are lucide's Hand and
// HandGrab (the paths of lucide-react's icons), drawn as an SVG in three times
// the size, so they stay sharp. A white outline under the black line keeps them
// visible on dark and bright video, like the system cursors; the colors live
// in a cursor image, outside the theme.

const HAND_PATHS = [
    "M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2",
    "M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2",
    "M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8",
    "M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
];

const HAND_GRAB_PATHS = [
    "M18 11.5V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1.4",
    "M14 10V8a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2",
    "M10 9.9V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v5",
    "M6 14a2 2 0 0 0-2-2 2 2 0 0 0-2 2",
    "M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0",
];

// 24px on screen, drawn at 72px: sharp up to a device pixel ratio of 3.
const SCALE = 3;

function cursorSvg(paths: string[]): string {
    const lines = (color: string, width: number) => paths
        .map((d) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`)
        .join("");
    const size = 24 * SCALE;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">${lines("white", 4)}${lines("black", 2)}</svg>`;
}

function cursorValue(paths: string[], fallback: string): string {
    const url = `url("data:image/svg+xml,${encodeURIComponent(cursorSvg(paths))}")`;
    // image-set tells Chrome the image is three times the size; the hotspot is the hand's middle.
    return `image-set(${url} ${SCALE}x) 12 12, ${fallback}`;
}

/** The open hand: the overlay can be grabbed here. */
export const grabCursor = cursorValue(HAND_PATHS, "grab");

/** The closed hand, while the overlay is moved. */
export const grabbingCursor = cursorValue(HAND_GRAB_PATHS, "grabbing");
