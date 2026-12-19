import { describe, expect, it } from "vitest";
import { notifyTabs } from "./notify-tabs";

describe("notifyTabs", () => {
    it("notifies every matching tab, also when one fails", async () => {
        const patterns: string[] = [];
        const notified: number[] = [];

        await notifyTabs("http://pi.local:8080/*", {
            findTabs: async (pattern) => {
                patterns.push(pattern);
                return [3, 7];
            },
            notify: async (tabId) => {
                if (tabId === 3) {
                    throw new Error("The tab was closed.");
                }
                notified.push(tabId);
            },
        });

        expect(patterns).toEqual(["http://pi.local:8080/*"]);
        expect(notified).toEqual([7]);
    });
});
