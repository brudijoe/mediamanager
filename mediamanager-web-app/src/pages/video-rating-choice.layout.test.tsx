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

    it.each([320, 432])("keeps radio, badge and text of each rating together at %ipx", async (viewportWidth) => {
        await page.viewport(viewportWidth, 800);
        render(
            <div style={{ width: dialogBodyWidth(viewportWidth) }}>
                <VideoRatingChoice idPrefix="rating" value="" onValueChange={() => {}} required={false} invalid={false} />
            </div>,
        );

        for (const radio of screen.getAllByRole("radio")) {
            const label = radio.parentElement?.querySelector("label") as HTMLElement;
            // The label does not wrap, and it sits on the radio's row.
            expect(label.getClientRects()).toHaveLength(1);
            expect(Math.abs(label.getBoundingClientRect().top - radio.getBoundingClientRect().top)).toBeLessThan(8);
        }
    });
});
