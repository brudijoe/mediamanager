// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailMediaCard, DetailRow, FactsCard } from "./detail-card";

function ChannelLikeCard() {
    return (
        <DetailMediaCard
            title="tripleS official"
            media={<div role="img" aria-label="Picture" className="size-32" />}
            actions={<button type="button">Delete</button>}
        >
            <DetailRow label="Type">Official</DetailRow>
            <DetailRow label="Added">01.06.2026</DetailRow>
        </DetailMediaCard>
    );
}

function measureChannelLikeCard() {
    const heading = screen.getByRole("heading", { level: 1, name: "tripleS official" });
    return {
        card: heading.closest('[data-slot="card"]')!.getBoundingClientRect(),
        title: heading.getBoundingClientRect(),
        rows: screen.getByText("Type").closest("dl")!.getBoundingClientRect(),
        picture: screen.getByRole("img", { name: "Picture" }).getBoundingClientRect(),
        action: screen.getByRole("button", { name: "Delete" }).getBoundingClientRect(),
    };
}

describe("DetailMediaCard", () => {
    // The phone and the desktop the app is made for.
    it.each([432, 1920])("puts the title and the rows right of the picture at %i px", async (width) => {
        await page.viewport(width, 900);
        render(<ChannelLikeCard />);

        const { title, rows, picture } = measureChannelLikeCard();
        expect(title.left).toBeGreaterThan(picture.right);
        expect(title.top).toBe(picture.top);
        expect(rows.left).toBe(title.left);
        expect(rows.top).toBeGreaterThan(title.bottom);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    it("puts the title and the rows below the picture on the smallest phone, without horizontal scrolling", async () => {
        await page.viewport(320, 640);
        render(<ChannelLikeCard />);

        const { title, picture } = measureChannelLikeCard();
        expect(title.top).toBeGreaterThan(picture.bottom);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // They belong to the card, not to the rows: the picture here is taller than title and rows.
    it.each([320, 432, 1920])("keeps the actions in the bottom right corner of the card at %i px", async (width) => {
        await page.viewport(width, 900);
        render(<ChannelLikeCard />);

        const { card, action } = measureChannelLikeCard();
        expect(card.right - action.right).toBeLessThan(20);
        expect(card.bottom - action.bottom).toBeLessThan(20);
    });
});

describe("FactsCard", () => {
    it("puts the action beside the last row instead of in a row of its own", async () => {
        await page.viewport(320, 640);
        render(
            <FactsCard actions={<button type="button">Edit</button>}>
                <DetailRow label="Status">Active</DetailRow>
                <DetailRow label="Videos">3</DetailRow>
            </FactsCard>,
        );

        const lastRow = screen.getByText("Videos", { selector: "dt" }).getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit" }).getBoundingClientRect();
        expect(edit.top).toBeLessThan(lastRow.bottom);
        expect(edit.bottom).toBeLessThanOrEqual(lastRow.bottom + 4);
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
