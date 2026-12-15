// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailCard, DetailRow } from "./detail-card";

function AlbumLikeCard() {
    return (
        <DetailCard media={<div role="img" aria-label="Cover" className="size-40 sm:size-48" />}>
            <DetailRow label="Released">01.06.2026</DetailRow>
            <DetailRow label="Rated">3/4 songs · 1 song skipped · a very long value that has to wrap on a phone</DetailRow>
        </DetailCard>
    );
}

describe("DetailCard", () => {
    it("puts the picture above the rows on the smallest phone, without horizontal scrolling", async () => {
        await page.viewport(320, 640);
        render(<AlbumLikeCard />);

        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const label = screen.getByText("Released").getBoundingClientRect();
        expect(cover.bottom).toBeLessThanOrEqual(label.top);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    it("puts the picture left of the rows from 640px", async () => {
        await page.viewport(640, 800);
        render(<AlbumLikeCard />);

        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const label = screen.getByText("Released").getBoundingClientRect();
        expect(cover.right).toBeLessThanOrEqual(label.left);
    });
});
