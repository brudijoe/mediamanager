import { afterEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "./scenes";
import { chromeDraftStore } from "./storage";

const scene: Scene = { id: "a", start: 565, end: 590, description: "", rating: null, memberIds: [], keywords: [], image: null };

// chrome.storage.local in memory, the part the store uses.
function stubChromeStorage(items: Record<string, unknown> = {}) {
    vi.stubGlobal("chrome", {
        storage: {
            local: {
                get: async (key: string) => (key in items ? { [key]: items[key] } : {}),
                set: async (values: Record<string, unknown>) => Object.assign(items, values),
                remove: async (key: string) => {
                    delete items[key];
                },
            },
        },
    });
    return items;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("chromeDraftStore", () => {
    it("keeps the draft per video", async () => {
        const items = stubChromeStorage();

        await chromeDraftStore.save("hOavoHSG7qc", { scenes: [scene], memberIds: [1, 4] });

        expect(await chromeDraftStore.load("hOavoHSG7qc")).toEqual({ scenes: [scene], memberIds: [1, 4] });
        expect(await chromeDraftStore.load("other")).toEqual({ scenes: [], memberIds: null });
        expect(Object.keys(items)).toEqual(["scenes:hOavoHSG7qc"]);
    });

    it("reads the scenes the first version saved", async () => {
        stubChromeStorage({ "scenes:hOavoHSG7qc": [scene] });

        expect(await chromeDraftStore.load("hOavoHSG7qc")).toEqual({ scenes: [scene], memberIds: null });
    });

    it("leaves nothing behind once everything is sent", async () => {
        const items = stubChromeStorage();
        await chromeDraftStore.save("hOavoHSG7qc", { scenes: [scene], memberIds: null });

        await chromeDraftStore.save("hOavoHSG7qc", { scenes: [], memberIds: null });

        expect(items).toEqual({});
    });
});
