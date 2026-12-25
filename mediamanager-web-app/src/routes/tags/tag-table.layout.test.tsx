// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { tagGroupInfo } from "@/lib/tag-groups";
import { testVideo } from "@/testing/video-fixtures";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { TagTable } from "./tag-table";

const keywords = [
    { id: 1, name: "funny", groups: ["artists" as const], videoCount: 91, highlightCount: 7 },
    { id: 2, name: "dramatic", groups: ["artists" as const], videoCount: 3, highlightCount: 5 },
    // Long names have to wrap instead of pushing the edit button off the screen.
    { id: 3, name: "a very long keyword name", groups: ["artists" as const], videoCount: 1, highlightCount: 0 },
];

/** True when the element is fully visible inside the window, i.e. not cut off. */
function isOnScreen(element: HTMLElement) {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth;
}

describe("TagTable columns", () => {
    test("starts the Keyword label level with the keywords and centers the numbers below their labels", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend([{ ...testVideo, keywords: ["funny"] }]).handlers);
        await page.viewport(1920, 900);
        renderWithQueryClient(<MemoryRouter><TagTable group={tagGroupInfo("artists")} /></MemoryRouter>);

        const badge = (await screen.findByRole("link", { name: "funny" })).getBoundingClientRect();
        const label = document.createRange();
        label.selectNodeContents(screen.getByRole("button", { name: /^Sort by keyword/ }).firstChild!);
        expect(Math.abs(label.getBoundingClientRect().left - badge.left)).toBeLessThan(1);

        const count = document.createRange();
        count.selectNodeContents(screen.getByRole("cell", { name: "1" }));
        const countBox = count.getBoundingClientRect();
        const sortBox = screen.getByRole("button", { name: /^Sort by videos/ }).getBoundingClientRect();
        expect(Math.abs((countBox.left + countBox.right) / 2 - (sortBox.left + sortBox.right) / 2)).toBeLessThan(1);
    });

    test("keeps all sort buttons in one line on the 432px phone", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend([{ ...testVideo, keywords: ["funny"] }]).handlers);
        await page.viewport(432, 900);
        renderWithQueryClient(<MemoryRouter><div className="px-4"><TagTable group={tagGroupInfo("artists")} /></div></MemoryRouter>);

        await screen.findByRole("link", { name: "funny" });
        // The fallback font has other widths, on GitHub's Linux wide enough to wrap the buttons.
        await document.fonts.ready;
        const tops = screen.getAllByRole("button", { name: /^Sort by/ }).map((button) => button.getBoundingClientRect().top);
        expect(tops).toHaveLength(4);
        expect(new Set(tops).size).toBe(1);
    });
});

describe.each([
    ["phone", 320, 640],
    ["desktop", 1280, 800],
])("TagTable layout on %s", (_name, width, height) => {
    test("shows the edit button of every row without horizontal scrolling", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend([{ ...testVideo, keywords: ["funny"] }]).handlers);
        await page.viewport(width, height);
        renderWithQueryClient(<MemoryRouter><TagTable group={tagGroupInfo("artists")} /></MemoryRouter>);

        expect(isOnScreen(await screen.findByRole("button", { name: "Edit funny" }))).toBe(true);
        expect(isOnScreen(screen.getByRole("button", { name: "Edit a very long keyword name" }))).toBe(true);
        expect(screen.getByRole("table").scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    test("shows each sort button exactly once", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend([{ ...testVideo, keywords: ["funny"] }]).handlers);
        await page.viewport(width, height);
        renderWithQueryClient(<MemoryRouter><TagTable group={tagGroupInfo("artists")} /></MemoryRouter>);
        await screen.findByRole("button", { name: "Edit funny" });

        // Hidden copies are not in the accessibility tree, so only visible buttons are found.
        for (const label of ["keyword", "videos", "highlights"]) {
            expect(screen.getAllByRole("button", { name: new RegExp(`^Sort by ${label}`) })).toHaveLength(1);
            expect(isOnScreen(screen.getByRole("button", { name: new RegExp(`^Sort by ${label}`) }))).toBe(true);
        }
    });
});
