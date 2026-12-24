// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./header";

// The real dot's size (size-3), without the health check it would start.
vi.mock("@/components/system-status", () => ({
    SystemStatusDot: () => <span className="flex size-3 shrink-0 rounded-full" />,
}));

describe("Header layout", () => {
    // 768px is the narrowest width with the utilities in the header, 1920px the desktop.
    it.for([768, 1920])("fits the main pages and the utilities in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        const artists = screen.getByRole("link", { name: "Artists" }).getBoundingClientRect();
        // The last main page must not run into the utilities.
        const entertainment = screen.getByRole("link", { name: "Entertainment" }).getBoundingClientRect();
        const keywords = screen.getByRole("link", { name: "Keywords" }).getBoundingClientRect();
        expect(keywords.left).toBeGreaterThanOrEqual(entertainment.right);
        const system = screen.getByRole("link", { name: "System" }).getBoundingClientRect();
        expect(Math.abs(system.top + system.height / 2 - (artists.top + artists.height / 2))).toBeLessThan(2);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // The smallest phone and the phone the app is used on: the main pages with their icons and the menu button.
    it.for([320, 432])("fits the main pages and the menu button in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        const videos = screen.getByRole("link", { name: "Videos" }).getBoundingClientRect();
        // Artists is the last of the main pages.
        const artists = screen.getByRole("link", { name: "Artists" }).getBoundingClientRect();
        const menu = screen.getByRole("button", { name: "Open menu" }).getBoundingClientRect();
        expect(artists.top).toBe(videos.top);
        expect(menu.left).toBeGreaterThanOrEqual(artists.right);
        expect(menu.right).toBeLessThanOrEqual(window.innerWidth);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
