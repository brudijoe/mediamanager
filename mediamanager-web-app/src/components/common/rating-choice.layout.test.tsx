// Loads the real styles to measure the chips and their colors.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";

import { RatingChoice } from "./rating-choice";

const NO_RATING = { rating: null, skipped: false };

/** Width of the details dialog's body: 2rem margin and 1rem padding on each side, at most 2xl (672px). */
function dialogBodyWidth(viewportWidth: number) {
    return Math.min(viewportWidth - 32, 672) - 32;
}

describe("RatingChoice layout", () => {
    it("puts Skip and all ten ratings in one row in the dialog on a desktop", async () => {
        await page.viewport(1920, 800);
        render(
            <div style={{ width: dialogBodyWidth(1920) }}>
                <RatingChoice idPrefix="rating" value={NO_RATING} onValueChange={() => {}} />
            </div>,
        );

        const tops = screen.getAllByRole("radio").map((radio) => Math.round(radio.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
    });

    it.each([320, 432])("keeps every chip as high as a badge and inside the dialog at %ipx", async (viewportWidth) => {
        await page.viewport(viewportWidth, 800);
        render(
            <div data-testid="body" style={{ width: dialogBodyWidth(viewportWidth) }}>
                <RatingChoice idPrefix="rating" value={NO_RATING} onValueChange={() => {}} />
            </div>,
        );

        const body = screen.getByTestId("body").getBoundingClientRect();
        for (const chip of screen.getAllByRole("radio")) {
            const box = chip.getBoundingClientRect();
            expect(box.height).toBeLessThan(24);
            expect(box.right).toBeLessThanOrEqual(body.right);
        }
    });

    it("gives all numbers the same width", async () => {
        await page.viewport(1920, 800);
        render(<RatingChoice idPrefix="rating" value={NO_RATING} onValueChange={() => {}} />);

        const one = screen.getByRole("radio", { name: "1" }).getBoundingClientRect().width;
        const ten = screen.getByRole("radio", { name: "10" }).getBoundingClientRect().width;
        expect(ten).toBe(one);
    });

    it("fills the chosen rating with its color, so it stands out", async () => {
        await page.viewport(1920, 800);
        render(<RatingChoice idPrefix="rating" value={{ rating: 9, skipped: false }} onValueChange={() => {}} />);

        const chosen = getComputedStyle(screen.getByRole("radio", { name: "9" })).backgroundColor;
        const other = getComputedStyle(screen.getByRole("radio", { name: "8" })).backgroundColor;
        expect(chosen).not.toBe(other);
    });

    it("fills a chosen Skip in gray, not in a rating color", async () => {
        await page.viewport(1920, 800);
        render(<RatingChoice idPrefix="rating" value={{ rating: null, skipped: true }} onValueChange={() => {}} />);

        const skip = getComputedStyle(screen.getByRole("radio", { name: "Skip" })).backgroundColor;
        const probe = document.createElement("div");
        probe.className = "bg-muted-foreground";
        document.body.append(probe);
        expect(skip).toBe(getComputedStyle(probe).backgroundColor);
        probe.remove();
    });
});
