// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen, within } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ListeningAlbumCard, ToListenAlbumCard } from "./album-cards";

// A real image that loads, so the card shows the <img> and not the placeholder.
const coverUrl = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

describe("ToListenAlbumCard layout", () => {
    // Same order as the To-Watch cards: names with delete, picture, then status.
    test("stacks the title, a centered 160px cover, and the controls", async () => {
        renderWithQueryClient(
            <div className="w-80">
                <ToListenAlbumCard album={makeAlbum({ status: "to-listen", coverUrl })} />
            </div>,
        );

        const cover = (await screen.findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const card = screen.getByTestId(`album-card-${makeAlbum().id}`);
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const status = within(card).getByRole("combobox").getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        expect(cover.top).toBeGreaterThan(title.bottom);
        expect(cover.width).toBe(160);
        expect(cover.height).toBe(160);
        const cardBox = card.getBoundingClientRect();
        expect(cover.left - cardBox.left).toBeCloseTo(cardBox.right - cover.right, 0);
        expect(status.top).toBeGreaterThan(cover.bottom);
        // Delete sits right of the artist line, above the title.
        const artistLine = within(card).getByText(/^tripleS ·/).getBoundingClientRect();
        expect(deleteButton.left).toBeGreaterThan(artistLine.right);
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(artistLine.top + artistLine.height / 2, 0);
        expect(deleteButton.bottom).toBeLessThanOrEqual(title.top + 4);
    });
});

describe("ListeningAlbumCard layout", () => {
    // Like the other cards: delete at the top right next to the artist, the status at the bottom left.
    test("puts delete at the top right and the status at the bottom", async () => {
        await page.viewport(414, 896);
        renderWithQueryClient(
            <div className="w-80">
                <ListeningAlbumCard album={makeAlbum({ status: "listening", coverUrl })} />
            </div>,
        );

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cardBox = card.getBoundingClientRect();
        const artistLine = within(card).getByText("tripleS").getBoundingClientRect();
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const songs = within(card).getByRole("list", { name: /^Songs of/ }).getBoundingClientRect();
        const status = within(card).getByRole("combobox", { name: /^Change status/ }).getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        expect(deleteButton.left).toBeGreaterThan(artistLine.right);
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(artistLine.top + artistLine.height / 2, 0);
        expect(deleteButton.bottom).toBeLessThanOrEqual(title.top + 4);
        expect(deleteButton.right).toBeLessThanOrEqual(cardBox.right);
        expect(status.top).toBeGreaterThan(songs.bottom);
        expect(status.left - cardBox.left).toBeLessThan(20);
    });

    // From xl the Listening column (next to To-Listen) is about 870px wide.
    test("puts the songs right of the facts from 1280px", async () => {
        await page.viewport(1280, 800);
        renderWithQueryClient(
            <div className="w-[870px]">
                <ListeningAlbumCard album={makeAlbum({ status: "listening", coverUrl })} />
            </div>,
        );

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const facts = within(card).getByText("Released").closest("dl")!.getBoundingClientRect();
        const songs = within(card).getByRole("list", { name: /^Songs of/ }).getBoundingClientRect();
        const status = within(card).getByRole("combobox", { name: /^Change status/ }).getBoundingClientRect();

        expect(songs.left).toBeGreaterThanOrEqual(facts.right);
        expect(songs.top).toBeLessThan(facts.bottom);
        expect(status.top).toBeGreaterThan(songs.bottom);
        // Same 160px cover as on the album page and the To-Listen cards.
        const cover = within(card).getByRole("img", { name: /^Cover of/ }).getBoundingClientRect();
        expect(cover.width).toBe(160);
        expect(cover.height).toBe(160);
    });

    // At lg the column is only about 615px: the songs would squeeze the facts.
    test("keeps the songs below the facts at 1024px", async () => {
        await page.viewport(1024, 800);
        renderWithQueryClient(
            <div className="w-[615px]">
                <ListeningAlbumCard album={makeAlbum({ status: "listening", coverUrl })} />
            </div>,
        );

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const facts = within(card).getByText("Released").closest("dl")!.getBoundingClientRect();
        const songs = within(card).getByRole("list", { name: /^Songs of/ }).getBoundingClientRect();

        expect(songs.top).toBeGreaterThanOrEqual(facts.bottom);
    });
});
