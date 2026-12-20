import { parseStoredPosition, type OverlayPosition } from "./overlay-position";

/** The storage key of the address; the background watches it. */
export const BASE_URL_KEY = "baseUrl";

/** The address of `npm run dev`; the options page changes it, e.g. to the Pi. */
export const DEFAULT_BASE_URL = "http://localhost:5173";

/** One-click choices on the options page: switching between dev and production is common. */
export const ADDRESS_PRESETS = [
    { label: "Dev", baseUrl: DEFAULT_BASE_URL },
    { label: "Pi", baseUrl: "http://192.168.0.9:5174" },
];

/** "http://pi.local:8080/" → "http://pi.local:8080", or null for anything but an http(s) address. */
export function normalizeBaseUrl(input: string): string | null {
    let url: URL;
    try {
        url = new URL(input.trim());
    } catch {
        return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        return null;
    }
    return url.origin;
}

/** The pattern Chrome needs for access to Mediamanager. */
export function originPattern(baseUrl: string): string {
    return `${baseUrl}/*`;
}

export async function loadBaseUrl(): Promise<string> {
    const stored = await chrome.storage.local.get(BASE_URL_KEY);
    const value = stored[BASE_URL_KEY];
    if (typeof value === "string") {
        return value;
    }
    return DEFAULT_BASE_URL;
}

export async function saveBaseUrl(baseUrl: string): Promise<void> {
    await chrome.storage.local.set({ [BASE_URL_KEY]: baseUrl });
}

/** Where the user moved the overlay to (see overlay-position.ts); the same for every video. */
const OVERLAY_POSITION_KEY = "overlayPosition";

export async function loadOverlayPosition(): Promise<OverlayPosition> {
    const stored = await chrome.storage.local.get(OVERLAY_POSITION_KEY);
    return parseStoredPosition(stored[OVERLAY_POSITION_KEY]);
}

export async function saveOverlayPosition(position: OverlayPosition): Promise<void> {
    await chrome.storage.local.set({ [OVERLAY_POSITION_KEY]: position });
}

/** The user wants the overlay solid all the time, not only under the mouse; the same for every video. */
const OVERLAY_SOLID_KEY = "overlaySolid";

export async function loadOverlaySolid(): Promise<boolean> {
    const stored = await chrome.storage.local.get(OVERLAY_SOLID_KEY);
    return stored[OVERLAY_SOLID_KEY] === true;
}

export async function saveOverlaySolid(solid: boolean): Promise<void> {
    await chrome.storage.local.set({ [OVERLAY_SOLID_KEY]: solid });
}
