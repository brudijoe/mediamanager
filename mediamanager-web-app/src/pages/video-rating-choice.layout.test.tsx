// Loads the real styles to measure whether the ratings stay in one row.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";

import { VideoRatingChoice } from "./video-rating-choice";

/** Width of the details dialog's body: 2rem margin and 1rem padding on each side, at most 2xl (672px). */
function dialogBodyWidth(viewportWidth: number) {
    return Math.min(viewportWidth - 32, 672) - 32;
}

describe("VideoRatingChoice layout", () => {
    it("puts all four ratings in one row in the dialog on a desktop", async () => {
        await page.viewport(1920, 800);
        render(
            <div style={{ width: dialogBodyWidth(1920) }}>
                <VideoRatingChoice idPrefix="rating" value="" onValueChange={() => {}} required={false} invalid={false} />
            </div>,
        );

        const tops = screen.getAllByRole("radio").map((radio) => Math.round(radio.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
    });

    it.each([320, 432])("keeps number and word of each rating on one line at %ipx", async (viewportWidth) => {
        await page.viewport(viewportWidth, 800);
        render(
            <div style={{ width: dialogBodyWidth(viewportWidth) }}>
                <VideoRatingChoice idPrefix="rating" value="" onValueChange={() => {}} required={false} invalid={false} />
            </div>,
        );

        const heights = screen.getAllByRole("radio").map((chip) => chip.getBoundingClientRect().height);
        expect(new Set(heights).size).toBe(1);
        // As high as a badge, not two lines.
        expect(heights[0]).toBeLessThan(24);
    });

    it("fills the chosen rating with its color, so it stands out", async () => {
        await page.viewport(1920, 800);
        render(<VideoRatingChoice idPrefix="rating" value="9" onValueChange={() => {}} required={false} invalid={false} />);

        const chosen = getComputedStyle(screen.getByRole("radio", { name: "9 Perfect" })).backgroundColor;
        const other = getComputedStyle(screen.getByRole("radio", { name: "8 Very good" })).backgroundColor;
        expect(chosen).not.toBe(other);
        expect(screen.getByRole("radio", { name: "9 Perfect" })).toBeChecked();
    });
});
