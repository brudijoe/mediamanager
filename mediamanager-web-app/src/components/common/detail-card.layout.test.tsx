// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailCard, DetailRow } from "./detail-card";

function AlbumLikeCard() {
    return (
        <DetailCard title="<LOVE&POP> pt.1" media={<div role="img" aria-label="Cover" className="size-40 sm:size-48" />}>
            <DetailRow label="Released">01.06.2026</DetailRow>
            <DetailRow label="Rated">3/4 songs · 1 song skipped · a very long value that has to wrap on a phone</DetailRow>
        </DetailCard>
    );
}

describe("DetailCard", () => {
    it("shows the title inside the card, above the picture and the rows", async () => {
        await page.viewport(1024, 800);
        render(<AlbumLikeCard />);

        const heading = screen.getByRole("heading", { level: 1, name: "<LOVE&POP> pt.1" });
        const card = heading.closest('[data-slot="card"]')!.getBoundingClientRect();
        const title = heading.getBoundingClientRect();
        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        expect(title.top).toBeGreaterThan(card.top);
        expect(title.bottom).toBeLessThanOrEqual(cover.top);
    });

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

    // Wrapping follows the room, not the sm breakpoint: a wide phone already has space beside the cover.
    it("puts the picture left of the rows on a 480px phone", async () => {
        await page.viewport(480, 800);
        render(<AlbumLikeCard />);

        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const label = screen.getByText("Released").getBoundingClientRect();
        expect(cover.right).toBeLessThanOrEqual(label.left);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // Under the title, picture and rows both start at the same line, whether the cover
    // is taller (album) or the rows are (video).
    it("lines up the tops of the picture and the rows below the title from 640px", async () => {
        await page.viewport(1024, 800);
        render(<AlbumLikeCard />);

        const title = screen.getByRole("heading", { level: 1 }).getBoundingClientRect();
        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const rows = screen.getByText("Released").closest("dl")!.getBoundingClientRect();
        expect(cover.top).toBe(rows.top);
        expect(cover.top).toBeGreaterThan(title.bottom);
    });
});
