// Loads the real styles to measure whether each card stays one row high.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";

import { VideoRatingCards } from "./video-rating-cards";

/** Width of the details dialog's body: 2rem margin and 1rem padding on each side, at most 2xl (672px). */
function dialogBodyWidth(viewportWidth: number) {
    return Math.min(viewportWidth - 32, 672) - 32;
}

describe("VideoRatingCards layout", () => {
    it.each([320, 640, 768, 1024])("keeps badge, text and radio in one row at %ipx", async (viewportWidth) => {
        await page.viewport(viewportWidth, 800);
        render(
            <div style={{ width: dialogBodyWidth(viewportWidth) }}>
                <VideoRatingCards idPrefix="rating" value="" onValueChange={() => {}} required={false} invalid={false} />
            </div>,
        );

        for (const radio of screen.getAllByRole("radio")) {
            const card = radio.closest("label") as HTMLElement;
            const badge = card.querySelector("[data-slot=badge]") as HTMLElement;
            const text = card.querySelector("span.font-normal") as HTMLElement;
            const rowTop = radio.getBoundingClientRect().top;
            // One row: the text does not wrap, and badge and radio sit side by side.
            expect(text.getClientRects()).toHaveLength(1);
            expect(Math.abs(badge.getBoundingClientRect().top - rowTop)).toBeLessThan(8);
            expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth + 1);
            // The text must not touch the radio: at least the 8px gap between them.
            expect(radio.getBoundingClientRect().left - text.getBoundingClientRect().right).toBeGreaterThanOrEqual(8);
        }
    });
});
