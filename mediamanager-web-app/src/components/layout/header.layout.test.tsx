// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { buttonVariants } from "@/components/ui/button";
import { Header } from "./header";

// Same size as the real button, without the health check it would start.
vi.mock("@/components/system-status", () => ({
    SystemStatus: () => <button type="button" className={buttonVariants({ variant: "ghost" })}>System status ●</button>,
    SystemStatusDot: () => null,
    SystemStatusDialog: () => null,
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
        const coverage = screen.getByRole("link", { name: "Coverage" }).getBoundingClientRect();
        expect(Math.abs(coverage.top + coverage.height / 2 - (artists.top + artists.height / 2))).toBeLessThan(2);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
