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
import { ListeningAlbumCard, ToListenAlbumCard } from "./album-cards";

// A real image that loads, so the card shows the <img> and not the placeholder.
const coverUrl = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

/** The artist beside the cover, not one of the same links in the list of songs. */
function findArtistLink(card: HTMLElement) {
    const header = within(card).getByRole("heading").parentElement!;
    return within(header).findByRole("link", { name: "tripleS" });
}

/** A To-Listen card as on the page: inside a router (artist link) with the artist list loaded. */
function renderToListenCard(width: string) {
    return renderWithQueryClient(
        <MemoryRouter>
            <div className={width}>
                <ToListenAlbumCard album={makeAlbum({ status: "to-listen", coverUrl })} />
            </div>
        </MemoryRouter>,
    );
}

describe("ToListenAlbumCard layout", () => {
    // Like a small Listening card: cover with type, title and artist beside it, then the controls.
    test("puts the text beside the small cover and the controls below", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        renderToListenCard("w-80");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const status = within(card).getByRole("combobox").getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        // Type, title and artist sit at the bottom of the cover, like on the Listening card.
        const artistLine = (await findArtistLink(card)).getBoundingClientRect();
        expect(artistLine.bottom).toBeCloseTo(cover.bottom, -1);
        // The status select is exactly as wide as the cover above it.
        expect(status.left).toBeCloseTo(cover.left, 0);
        expect(status.width).toBeCloseTo(cover.width, 0);
        // The title is larger than the artist line, so it reads first.
        const titleSize = parseFloat(getComputedStyle(within(card).getByRole("heading")).fontSize);
        const artistSize = parseFloat(getComputedStyle((await findArtistLink(card))).fontSize);
        expect(titleSize).toBeGreaterThan(artistSize);
        expect(status.top).toBeGreaterThan(cover.bottom);
        // Delete sits in the status row, at the right edge.
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(status.top + status.height / 2, 0);
        expect(deleteButton.left).toBeGreaterThan(status.right);
        expect(card.getBoundingClientRect().right - deleteButton.right).toBeLessThan(20);
    });

    // A 320px phone leaves about 270px for the card's content: the text still fits beside the cover.
    test("keeps the text right of the cover on a 320px phone without overflow", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(320, 640);
        renderToListenCard("w-[288px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const artist = (await findArtistLink(card)).getBoundingClientRect();

        expect(artist.left).toBeGreaterThanOrEqual(cover.right);
        expect(artist.right).toBeLessThanOrEqual(card.getBoundingClientRect().right);
        expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    });
});

/** The Listening card as on the page: inside a router (artist link) with the artist list loaded. */
function renderListeningCard(width: string) {
    return renderWithQueryClient(
        <MemoryRouter>
            <div className={width}>
                <ListeningAlbumCard album={makeAlbum({ status: "listening", coverUrl })} />
            </div>
        </MemoryRouter>,
    );
}

describe("ListeningAlbumCard layout", () => {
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

    // Type, title and artist sit beside the cover, so there is no empty row above it.
    test("puts type, title and artist beside the cover on the Moto g75 and the songs below", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]));
        await page.viewport(432, 900);
        renderListeningCard("w-[376px]");

        const card = await screen.findByTestId(`album-card-${makeAlbum().id}`);
        const cover = (await within(card).findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const artist = (await findArtistLink(card)).getBoundingClientRect();
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const songs = within(card).getByRole("table", { name: /^Songs of/ }).getBoundingClientRect();

        expect(cover.top - card.getBoundingClientRect().top).toBeLessThan(20);
        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        expect(artist.left).toBeGreaterThanOrEqual(cover.right);
        expect(artist.top).toBeGreaterThan(title.bottom);
        expect(artist.bottom).toBeLessThanOrEqual(cover.bottom);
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
        // Type, title and the artist line sit at the bottom of the cover, like on a record shelf.
        const artistLine = (await findArtistLink(card)).getBoundingClientRect();
        expect(artistLine.bottom).toBeCloseTo(cover.bottom, -1);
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
