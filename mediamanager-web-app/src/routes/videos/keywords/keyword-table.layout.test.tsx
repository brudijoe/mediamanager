// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { KeywordTable } from "./keyword-table";

vi.mock("@/hooks/useKeywords", () => ({
    useKeywords: () => ({
        data: [
            { id: 1, name: "funny", videoCount: 91, highlightCount: 7 },
            { id: 2, name: "dramatic", videoCount: 3, highlightCount: 5 },
            // Long names have to wrap instead of pushing the edit button off the screen.
            { id: 3, name: "a very long keyword name", videoCount: 1, highlightCount: 0 },
        ],
        isPending: false,
        isError: false,
    }),
    useRenameKeyword: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false }),
}));

/** True when the element is fully visible inside the window, i.e. not cut off. */
function isOnScreen(element: HTMLElement) {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth;
}

describe.each([
    ["phone", 320, 640],
    ["desktop", 1280, 800],
])("KeywordTable layout on %s", (_name, width, height) => {
    it("shows the edit button of every row without horizontal scrolling", async () => {
        await page.viewport(width, height);
        render(<KeywordTable />);

        expect(isOnScreen(screen.getByRole("button", { name: "Edit funny" }))).toBe(true);
        expect(isOnScreen(screen.getByRole("button", { name: "Edit a very long keyword name" }))).toBe(true);
        expect(screen.getByRole("table").scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    it("shows each sort button exactly once", async () => {
        await page.viewport(width, height);
        render(<KeywordTable />);

        // Hidden copies are not in the accessibility tree, so only visible buttons are found.
        for (const label of ["keyword", "videos", "highlights"]) {
            expect(screen.getAllByRole("button", { name: new RegExp(`^Sort by ${label}`) })).toHaveLength(1);
            expect(isOnScreen(screen.getByRole("button", { name: new RegExp(`^Sort by ${label}`) }))).toBe(true);
        }
    });
});
