// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailMediaCard, DetailRow, FactsCard } from "./detail-card";

const picture = <div role="img" aria-label="Picture" className="size-20" />;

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

describe("rows beside a picture", () => {
    it("has columns from 1024 px, but not beside a video's thumbnail, where they would have no room", async () => {
        await page.viewport(1024, 900);
        const rows = Array.from({ length: 7 }, (_, index) => (
            <DetailRow key={index} label={`Row ${index + 1}`}>29.11.2026</DetailRow>
        ));
        render(
            <>
                <DetailMediaCard title="Video" media={<div className="h-45 w-80" />} flowRows>{rows}</DetailMediaCard>
                <FactsCard picture={picture}>{rows}</FactsCard>
            </>,
        );

        const labels = screen.getAllByRole("term").map((label) => label.getBoundingClientRect());
        const [video, facts] = [labels.slice(0, 7), labels.slice(7)];
        expect(new Set(video.map((label) => label.left)).size).toBe(1);
        expect(new Set(facts.map((label) => label.left)).size).toBe(3);
    });

    // The first width with columns beside both pictures, and the desktop.
    it.each([1536, 1920])("keeps the same distance between the columns of a narrow and a wide card at %i px", async (width) => {
        await page.viewport(width, 900);
        const rows = Array.from({ length: 7 }, (_, index) => (
            <DetailRow key={index} label={`Row ${index + 1}`}>29.11.2026</DetailRow>
        ));
        render(
            <>
                <div className="w-[800px]">
                    <DetailMediaCard title="Video" media={<div className="h-45 w-80" />} flowRows>{rows}</DetailMediaCard>
                </div>
                <FactsCard picture={<div className="size-20" />}>{rows}</FactsCard>
            </>,
        );

        const labels = screen.getAllByRole("term").map((label) => label.getBoundingClientRect());
        const [video, facts] = [labels.slice(0, 7), labels.slice(7)];
        // 6 rows beside a thumbnail, 3 beside a round picture.
        expect(video[6].top).toBe(video[0].top);
        expect(facts[3].top).toBe(facts[0].top);
        expect(facts[6].top).toBe(facts[0].top);
        expect(facts[3].left - facts[0].left).toBeCloseTo(video[6].left - video[0].left, 0);
    });

    it("moves rows into the next column when a wrapping value would push them below the picture", async () => {
        await page.viewport(1920, 900);
        const card = (width: number, title: string) => (
            <div style={{ width }}>
                <DetailMediaCard title="Video" titleHidden media={<div role="img" aria-label="Picture" className="h-45 w-80" />} flowRows>
                    <DetailRow label="Title">{title}</DetailRow>
                    {Array.from({ length: 7 }, (_, index) => (
                        <DetailRow key={index} label={`Row ${index + 1}`}>29.11.2026</DetailRow>
                    ))}
                </DetailMediaCard>
            </div>
        );
        const longTitle = "A long video title that needs several lines ".repeat(3);
        const label = (name: string) => screen.getByText(name, { selector: "dt" }).getBoundingClientRect();
        const { rerender } = render(card(1000, longTitle));

        // Six rows of one line would fit, so only the wrapped title moves "Row 5" on.
        expect(label("Row 5").left).toBeGreaterThan(label("Title").left);
        const picture = screen.getByRole("img", { name: "Picture" }).getBoundingClientRect();
        for (const term of screen.getAllByRole("term")) {
            expect(term.getBoundingClientRect().bottom).toBeLessThanOrEqual(picture.bottom);
        }

        // A shorter title makes room again.
        rerender(card(1000, "Short"));
        expect(label("Row 5").left).toBe(label("Title").left);
        expect(label("Row 6").top).toBe(label("Title").top);
    });

    it("leaves a long value where it is when the next column would make the card higher", async () => {
        await page.viewport(1920, 900);
        const longTitle = "A long video title that needs several lines ".repeat(3);
        render(
            <div className="w-[700px]">
                <DetailMediaCard title="Video" media={<div className="h-45 w-80" />} flowRows>
                    <DetailRow label="First">A value of some length</DetailRow>
                    <DetailRow label="Title">{longTitle}</DetailRow>
                    {Array.from({ length: 6 }, (_, index) => (
                        <DetailRow key={index} label={`Row ${index + 1}`}>29.11.2026</DetailRow>
                    ))}
                </DetailMediaCard>
            </div>,
        );

        const label = (name: string) => screen.getByText(name, { selector: "dt" }).getBoundingClientRect();
        // The title alone is higher than the picture, but it stays below "First"; the short rows move on.
        expect(label("Title").left).toBe(label("First").left);
        expect(label("Row 1").top).toBe(label("First").top);
    });
});
