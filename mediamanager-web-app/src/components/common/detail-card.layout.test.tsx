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

    // Picture and rows are two boxes: the shorter one sits in the middle of the taller one,
    // whether that is a tall cover (album) or many rows (video).
    it("centers the picture and the rows on each other from 640px", async () => {
        await page.viewport(1024, 800);
        render(<AlbumLikeCard />);

        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const rows = screen.getByText("Released").closest("dl")!.getBoundingClientRect();
        const coverMiddle = cover.top + cover.height / 2;
        const rowsMiddle = rows.top + rows.height / 2;
        expect(Math.abs(coverMiddle - rowsMiddle)).toBeLessThanOrEqual(1);
    });
});
