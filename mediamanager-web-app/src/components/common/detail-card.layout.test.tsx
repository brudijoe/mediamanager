// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailCard, DetailRow, FactsCard } from "./detail-card";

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
        await page.viewport(1920, 1000);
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

    // Wrapping follows the room, not the sm breakpoint: a wide phone already has space beside the cover.
    it("puts the picture left of the rows on the 450px phone", async () => {
        await page.viewport(432, 800);
        render(<AlbumLikeCard />);

        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const label = screen.getByText("Released").getBoundingClientRect();
        expect(cover.right).toBeLessThanOrEqual(label.left);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // Under the title, picture and rows both start at the same line, whether the cover
    // is taller (album) or the rows are (video).
    it("lines up the tops of the picture and the rows below the title", async () => {
        await page.viewport(1920, 1000);
        render(<AlbumLikeCard />);

        const title = screen.getByRole("heading", { level: 1 }).getBoundingClientRect();
        const cover = screen.getByRole("img", { name: "Cover" }).getBoundingClientRect();
        const rows = screen.getByText("Released").closest("dl")!.getBoundingClientRect();
        expect(cover.top).toBe(rows.top);
        expect(cover.top).toBeGreaterThan(title.bottom);
    });

    it("puts the status at the bottom left and the actions at the bottom right, below a title of full width", async () => {
        await page.viewport(320, 640);
        render(
            <DetailCard
                title="A title"
                status={<button type="button">Status</button>}
                actions={<button type="button">Delete</button>}
            >
                <DetailRow label="Released">01.06.2026</DetailRow>
            </DetailCard>,
        );

        const card = screen.getByRole("heading", { level: 1 }).closest('[data-slot="card"]')!.getBoundingClientRect();
        const title = screen.getByRole("heading", { level: 1 }).getBoundingClientRect();
        const rows = screen.getByText("Released").closest("dl")!.getBoundingClientRect();
        const status = screen.getByRole("button", { name: "Status" }).getBoundingClientRect();
        const deleteButton = screen.getByRole("button", { name: "Delete" }).getBoundingClientRect();
        expect(card.right - title.right).toBeLessThan(20);
        expect(status.top).toBeGreaterThan(rows.bottom);
        expect(deleteButton.top).toBe(status.top);
        expect(card.right - deleteButton.right).toBeLessThan(20);
    });

    // Without a status a row of its own would only hold the icon, e.g. on the channel page.
    it("puts the actions beside the last row instead of in a row of their own when there is no status", async () => {
        await page.viewport(320, 640);
        render(
            <DetailCard title="tripleS" actions={<button type="button">Edit channel</button>}>
                <DetailRow label="Status">Active</DetailRow>
                <DetailRow label="Videos">3</DetailRow>
            </DetailCard>,
        );

        const card = screen.getByRole("heading", { level: 1 }).closest('[data-slot="card"]')!.getBoundingClientRect();
        const lastRow = screen.getByText("Videos", { selector: "dt" }).getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit channel" }).getBoundingClientRect();
        expect(edit.bottom).toBeLessThanOrEqual(lastRow.bottom + 4);
        expect(edit.top).toBeLessThan(lastRow.bottom);
        expect(card.right - edit.right).toBeLessThan(20);
    });

    // E.g. a channel on the desktop: its picture is taller than its few rows.
    it("keeps the actions level with the last row when the picture is taller than the rows", async () => {
        await page.viewport(1920, 1000);
        render(
            <DetailCard
                title="tripleS"
                media={<div role="img" aria-label="Picture" className="size-32" />}
                actions={<button type="button" className="h-7">Edit channel</button>}
            >
                <DetailRow label="Type">Official</DetailRow>
                <DetailRow label="YouTube"><a href="https://www.youtube.com" className="inline-flex h-7 items-center">Open</a></DetailRow>
            </DetailCard>,
        );

        const picture = screen.getByRole("img", { name: "Picture" }).getBoundingClientRect();
        const link = screen.getByRole("link", { name: "Open" }).getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit channel" }).getBoundingClientRect();
        // The picture really is taller, else the test proves nothing.
        expect(picture.bottom).toBeGreaterThan(link.bottom + 10);
        const middle = (box: DOMRect) => box.top + box.height / 2;
        expect(Math.abs(middle(edit) - middle(link))).toBeLessThanOrEqual(2);
    });

    it("keeps the labels evenly spaced and at the first line when a value wraps", async () => {
        await page.viewport(432, 900);
        render(
            <FactsCard>
                <DetailRow label="Used">12.3 GB</DetailRow>
                <DetailRow label="Device">/dev/sda1</DetailRow>
                <DetailRow label="Folder">/var/lib/docker/volumes/mediamanager_pictures/_data/members/and/more/folders</DetailRow>
                <DetailRow label="Total">58.0 GB</DetailRow>
            </FactsCard>,
        );

        const label = (name: string) => screen.getByText(name, { selector: "dt" }).getBoundingClientRect();
        const folderValue = screen.getByText(/^\/var\/lib/).getBoundingClientRect();
        // The path really wraps, else the test proves nothing.
        expect(folderValue.height).toBeGreaterThan(label("Folder").height * 1.5);
        // The label sits at the first line of its value, not in the middle of it.
        expect(Math.abs(label("Folder").top - folderValue.top)).toBeLessThanOrEqual(1);
        // So Device → Folder is as far as Used → Device.
        expect(label("Folder").top - label("Device").top).toBeCloseTo(label("Device").top - label("Used").top, 0);
    });
});
