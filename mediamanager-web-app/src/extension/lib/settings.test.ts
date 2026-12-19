import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_BASE_URL, loadBaseUrl, loadOverlayPosition, normalizeBaseUrl, saveBaseUrl, saveOverlayPosition } from "./settings";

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

    it("starts at the bottom and remembers where the overlay was moved", async () => {
        const items: Record<string, unknown> = {};
        vi.stubGlobal("chrome", {
            storage: {
                local: {
                    get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
                    set: async (values: Record<string, unknown>) => Object.assign(items, values),
                },
            },
        });

        expect(await loadOverlayPosition()).toBe(0);
        await saveOverlayPosition(0.4);
        expect(await loadOverlayPosition()).toBe(0.4);
    });

    it("ignores a stored value that is no share of the room", async () => {
        vi.stubGlobal("chrome", {
            storage: { local: { get: async () => ({ overlayPosition: 7 }) } },
        });

        expect(await loadOverlayPosition()).toBe(0);
    });
});
