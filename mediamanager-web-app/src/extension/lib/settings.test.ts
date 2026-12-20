import { afterEach, describe, expect, it, vi } from "vitest";
import { ADDRESS_PRESETS, DEFAULT_BASE_URL, loadBaseUrl, loadOverlayPosition, loadOverlaySolid, normalizeBaseUrl, saveBaseUrl, saveOverlayPosition, saveOverlaySolid } from "./settings";

describe("normalizeBaseUrl", () => {
    it("keeps only the origin of an http(s) address", () => {
        expect(normalizeBaseUrl(" http://pi.local:8080/videos ")).toBe("http://pi.local:8080");
        expect(normalizeBaseUrl("https://media.example/")).toBe("https://media.example");
    });

    it("rejects anything else", () => {
        expect(normalizeBaseUrl("pi.local")).toBeNull();
        expect(normalizeBaseUrl("ftp://pi.local")).toBeNull();
    });
});

describe("ADDRESS_PRESETS", () => {
    it("offers dev first, then the Pi, as addresses the options page can save", () => {
        expect(ADDRESS_PRESETS.map((preset) => preset.label)).toEqual(["Dev", "Pi"]);
        expect(ADDRESS_PRESETS[0].baseUrl).toBe(DEFAULT_BASE_URL);
        for (const preset of ADDRESS_PRESETS) {
            expect(normalizeBaseUrl(preset.baseUrl)).toBe(preset.baseUrl);
        }
    });
});

describe("loadBaseUrl and saveBaseUrl", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("uses the address of npm run dev until another one is saved", async () => {
        const items: Record<string, unknown> = {};
        vi.stubGlobal("chrome", {
            storage: {
                local: {
                    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
                    set: async (values: Record<string, unknown>) => Object.assign(items, values),
                },
            },
        });

        expect(await loadBaseUrl()).toBe(DEFAULT_BASE_URL);
        await saveBaseUrl("http://pi.local:8080");
        expect(await loadBaseUrl()).toBe("http://pi.local:8080");
    });
});

describe("loadOverlayPosition and saveOverlayPosition", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("starts at the bottom left and remembers where the overlay was moved", async () => {
        const items: Record<string, unknown> = {};
        vi.stubGlobal("chrome", {
            storage: {
                local: {
                    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
                    set: async (values: Record<string, unknown>) => Object.assign(items, values),
                },
            },
        });

        expect(await loadOverlayPosition()).toEqual({ x: 0, y: 0 });
        await saveOverlayPosition({ x: 0.6, y: 0.4 });
        expect(await loadOverlayPosition()).toEqual({ x: 0.6, y: 0.4 });
    });

    it("ignores a stored value that is no share of the room", async () => {
        vi.stubGlobal("chrome", {
            storage: { local: { get: async () => ({ overlayPosition: 7 }) } },
        });

        expect(await loadOverlayPosition()).toEqual({ x: 0, y: 0 });
    });

    it("keeps the height an older version stored", async () => {
        vi.stubGlobal("chrome", {
            storage: { local: { get: async () => ({ overlayPosition: 0.3 }) } },
        });

        expect(await loadOverlayPosition()).toEqual({ x: 0, y: 0.3 });
    });
});

describe("loadOverlaySolid and saveOverlaySolid", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("starts see-through and remembers when the user wants it solid", async () => {
        const items: Record<string, unknown> = {};
        vi.stubGlobal("chrome", {
            storage: {
                local: {
                    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
                    set: async (values: Record<string, unknown>) => Object.assign(items, values),
                },
            },
        });

        expect(await loadOverlaySolid()).toBe(false);
        await saveOverlaySolid(true);
        expect(await loadOverlaySolid()).toBe(true);
    });
});
