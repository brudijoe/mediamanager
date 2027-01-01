// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen, within } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ListeningAlbum, ToListenAlbumRow } from "./album-cards";

// A real image that loads, so the card shows the <img> and not the placeholder.
const coverUrl = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

describe("ToListenAlbumRow layout", () => {
    test.for([{ width: "w-[288px]" }, { width: "w-80" }])("puts the text beside the small cover and the controls below ($width)", async ({ width }, { worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        renderWithQueryClient(<ul className={width}><ToListenAlbumRow album={makeAlbum({ status: "to-listen", coverUrl })} /></ul>);

        const row = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = within(row).getByRole("img", { name: /^Cover of/ }).getBoundingClientRect();
        const title = within(row).getByRole("heading").getBoundingClientRect();
        const status = within(row).getByRole("combobox").getBoundingClientRect();
        const deleteButton = within(row).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        // 48px, like every cover in a row.
        expect(cover.width).toBe(48);
        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        expect(status.top).toBeGreaterThanOrEqual(cover.bottom);
        expect(status.left).toBeCloseTo(cover.left, 0);
        // Delete sits in the status row, at the right edge.
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(status.top + status.height / 2, 0);
        expect(row.getBoundingClientRect().right - deleteButton.right).toBeLessThan(20);
        expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    });
});

/** The Listening card as on the page: inside a router (artist link) with the artist list loaded. */
function renderListeningCard(width: string) {
    return renderWithQueryClient(
        <MemoryRouter>
            <div className={width}>
                <ListeningAlbum album={makeAlbum({ status: "listening", coverUrl })} />
            </div>
        </MemoryRouter>,
    );
}

describe("ListeningAlbum layout", () => {
    // Header, songs, then the action row: status at the bottom left, delete at the bottom right.
    test("puts the status at the bottom left and delete at the bottom right", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(432, 900);
        renderListeningCard("w-[376px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cardBox = card.getBoundingClientRect();
        const songs = within(card).getByRole("table", { name: /^Songs of/ }).getBoundingClientRect();
        const status = within(card).getByRole("combobox", { name: /^Change status/ }).getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        expect(status.top).toBeGreaterThan(songs.bottom);
        expect(status.left - cardBox.left).toBeLessThan(20);
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(status.top + status.height / 2, 0);
        expect(deleteButton.right).toBeLessThanOrEqual(cardBox.right);
        expect(cardBox.right - deleteButton.right).toBeLessThan(20);
    });

    // Type, title and facts sit beside the cover, so there is no empty row above it.
    test("puts type, title and facts beside the cover on the Moto g75 and the songs below", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(432, 900);
        renderListeningCard("w-[376px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const facts = within(card).getByText("7 songs").getBoundingClientRect();
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const songs = within(card).getByRole("table", { name: /^Songs of/ }).getBoundingClientRect();

        expect(cover.top - card.getBoundingClientRect().top).toBeLessThan(20);
        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        expect(facts.left).toBeGreaterThanOrEqual(cover.right);
        expect(facts.top).toBeGreaterThan(title.bottom);
        expect(facts.bottom).toBeLessThanOrEqual(cover.bottom);
        expect(songs.top).toBeGreaterThanOrEqual(cover.bottom);
    });

    // A 320px phone leaves no 176px for the text beside the 160px cover.
    test("puts the text below the cover on a 320px phone without overflow", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(320, 800);
        renderListeningCard("w-[288px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cardBox = card.getBoundingClientRect();
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const title = within(card).getByRole("heading").getBoundingClientRect();

        expect(title.top).toBeGreaterThanOrEqual(cover.bottom);
        expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
        expect(title.right).toBeLessThanOrEqual(cardBox.right);
    });

    // At 1920px the Listening column is about 1100px wide.
    test("shows the 160px cover and a 30px title on the 1920px desktop", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(1920, 1000);
        renderListeningCard("w-[1100px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const title = within(card).getByRole("heading");

        expect(cover.width).toBe(160);
        expect(parseFloat(getComputedStyle(title).fontSize)).toBe(30);
        // Type, title and facts sit at the bottom of the cover, like on a record shelf.
        const facts = within(card).getByText("7 songs").getBoundingClientRect();
        expect(facts.bottom).toBeCloseTo(cover.bottom, -1);
    });
});

describe("TrackList", () => {
    test("highlights the song row under the pointer", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(1024, 800);
        renderListeningCard("w-[870px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        // The first row holds the column headers.
        const row = within(card).getAllByRole("row")[1];
        const before = getComputedStyle(row).backgroundColor;

        await userEvent.hover(row);

        await expect.poll(() => getComputedStyle(row).backgroundColor).not.toBe(before);
    });
});
