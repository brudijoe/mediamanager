// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen, within } from "@testing-library/react";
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
        const tags = screen.getByRole("link", { name: "Tags" }).getBoundingClientRect();
        expect(tags.left).toBeGreaterThanOrEqual(entertainment.right);
        const system = screen.getByRole("link", { name: "System" }).getBoundingClientRect();
        expect(Math.abs(system.top + system.height / 2 - (artists.top + artists.height / 2))).toBeLessThan(2);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // The smallest phone, the phone the app is used on, and the narrowest and widest header with
    // labels and the menu button.
    it.for([320, 432, 640, 767])("fits the main pages and the menu button in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        const navigation = screen.getByRole("navigation", { name: "Main categories" });
        const links = within(navigation).getAllByRole("link").map((link) => link.getBoundingClientRect());
        expect(links).toHaveLength(4);
        const menu = screen.getByRole("button", { name: "Open menu" }).getBoundingClientRect();
        const logo = screen.getByRole("link", { name: "Mediamanager home" }).getBoundingClientRect();
        expect(logo.width).toBeGreaterThan(0);
        expect(links[0].left).toBeGreaterThanOrEqual(logo.right);
        // Hidden links have no size.
        expect(links.every((link) => link.width > 0)).toBe(true);
        expect(links.every((link) => link.top === links[0].top)).toBe(true);
        expect(links.every((link, index) => index === 0 || link.left >= links[index - 1].right)).toBe(true);
        expect(menu.left).toBeGreaterThanOrEqual(links[3].right);
        expect(menu.right).toBeLessThanOrEqual(window.innerWidth);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
