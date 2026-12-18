// Loads the real styles, so the page's computed style can be checked.
import "@/index.css";
import { page } from "vitest/browser";
import { describe, expect, test } from "vitest";

function scrollbarGutter() {
    return getComputedStyle(document.documentElement).scrollbarGutter;
}

// On a desktop, a long page shows a 15px scrollbar and a short one none, which moved the centered
// content 7.5px sideways between pages (Music and Artists against Videos). The test browser shows
// no scrollbar for the page, so the shift cannot be measured here; the tests check the rule instead.
describe("Page scrollbar", () => {
    test("keeps room for the scrollbar on every page at 1920 px", async () => {
        await page.viewport(1920, 900);

        expect(scrollbarGutter()).toBe("stable");
    });

    test("shows a thin scrollbar like shadcn's ScrollArea", () => {
        expect(getComputedStyle(document.documentElement).scrollbarWidth).toBe("thin");
    });

    // Phones lay their scrollbar over the page, so the room would only make the content narrower.
    test("keeps no room for the scrollbar at 432 px", async () => {
        await page.viewport(432, 900);

        expect(scrollbarGutter()).toBe("auto");
    });
});
