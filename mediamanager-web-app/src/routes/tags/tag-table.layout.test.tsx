// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { tagGroupInfo } from "@/lib/tag-groups";
import { testVideo } from "@/testing/video-fixtures";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { TagTable } from "./tag-table";

const videos = [{ ...testVideo, keywords: ["funny"] }];
const keywords = [
    makeKeyword({ id: 1, name: "funny", videos }),
    makeKeyword({ id: 2, name: "dramatic", videos }),
    // Long names have to wrap instead of pushing the edit button off the screen.
    makeKeyword({ id: 3, name: "a very long keyword name", videos }),
];

/** True when the element is fully visible inside the window, i.e. not cut off. */
function isOnScreen(element: HTMLElement) {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth;
}

describe("TagTable columns", () => {
    test("starts the Keyword label level with the keywords and centers the numbers below their labels", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend(videos).handlers);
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

    test.for([320, 432])("puts every value below its own header at %i px", async (width, { worker }) => {
        const ratedVideos = [1, 2, 3].map((id) => ({ ...testVideo, id, status: "watched" as const, isSeen: true, rating: 9, keywords: ["funny"] }));
        const ratedKeywords = [makeKeyword({ id: 1, name: "funny", videos: ratedVideos })];
        worker.use(...createKeywordBackend(ratedKeywords).handlers, ...createVideoBackend(ratedVideos).handlers);
        await page.viewport(width, 900);
        renderWithQueryClient(<MemoryRouter><div className="px-4"><TagTable group={tagGroupInfo("artists")} /></div></MemoryRouter>);

        const badge = (await screen.findByLabelText("Video rating 9")).getBoundingClientRect();
        const name = screen.getByRole("link", { name: "funny" }).getBoundingClientRect();
        const ratingSort = screen.getByRole("button", { name: /^Sort by rating/ }).getBoundingClientRect();
        const videosSort = screen.getByRole("button", { name: /^Sort by videos/ }).getBoundingClientRect();
        const count = screen.getByRole("cell", { name: "3" }).getBoundingClientRect();

        // The rating sits beside the name, not below it.
        expect(badge.left).toBeGreaterThanOrEqual(name.right);
        expect(Math.abs((badge.left + badge.right) / 2 - (ratingSort.left + ratingSort.right) / 2)).toBeLessThan(1);
        expect(Math.abs((count.left + count.right) / 2 - (videosSort.left + videosSort.right) / 2)).toBeLessThan(1);
    });

    test("keeps the arrow of the sorted name clear of the next header on the smallest phone", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend(videos).handlers);
        await page.viewport(320, 900);
        renderWithQueryClient(<MemoryRouter><div className="px-4"><TagTable group={tagGroupInfo("artists")} /></div></MemoryRouter>);

        await screen.findByRole("link", { name: "funny" });
        // The fallback font has other widths.
        await document.fonts.ready;
        await page.getByRole("button", { name: /^Sort by keyword/ }).click();
        await screen.findByRole("button", { name: "Sort by keyword descending" });

        const arrow = screen.getByRole("button", { name: /^Sort by keyword/ }).querySelector("svg")!.getBoundingClientRect();
        const star = screen.getByRole("button", { name: /^Sort by rating/ }).querySelector("svg")!.getBoundingClientRect();
        expect(arrow.width).toBeGreaterThan(0);
        expect(arrow.right).toBeLessThanOrEqual(star.left);
    });
});

describe.each([
    ["phone", 320, 640],
    ["desktop", 1024, 800],
])("TagTable layout on %s", (_name, width, height) => {
    test("shows the edit button of every row without horizontal scrolling", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend(videos).handlers);
        await page.viewport(width, height);
        renderWithQueryClient(<MemoryRouter><TagTable group={tagGroupInfo("artists")} /></MemoryRouter>);

        expect(isOnScreen(await screen.findByRole("button", { name: "Edit funny" }))).toBe(true);
        expect(isOnScreen(screen.getByRole("button", { name: "Edit a very long keyword name" }))).toBe(true);
        expect(screen.getByRole("table").scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    test("shows each sort button exactly once", async ({ worker }) => {
        worker.use(...createKeywordBackend(keywords).handlers, ...createVideoBackend(videos).handlers);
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
