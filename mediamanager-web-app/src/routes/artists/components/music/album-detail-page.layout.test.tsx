// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { screen, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { AlbumDetailPage } from "./album-detail-page";

function renderAlbumPage() {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={["/artists/triples/music/2026/1"]}>
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route path="music/:year/:albumId" element={<AlbumDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

/** Cover, title and songs, all in one card like on the Listening card. */
async function findParts() {
    const title = await screen.findByRole("heading", { level: 1 });
    const card = title.closest<HTMLElement>('[data-slot="card"]')!;
    return {
        card,
        title: title.getBoundingClientRect(),
        cover: within(card).getByRole("img", { name: /^No cover for/ }).getBoundingClientRect(),
        songs: within(card).getByRole("table", { name: /^Songs of/ }).getBoundingClientRect(),
        status: within(card).getByRole("combobox", { name: /^Change status/ }).getBoundingClientRect(),
    };
}

function startBackend(worker: SetupWorker) {
    worker.use(...createAlbumBackend([makeAlbum({ artistId: 4 })]).handlers, artistsHandler([makeArtist()]));
}

describe("AlbumDetailPage layout", () => {
    // Same parts as the Listening card: header, songs, status. Edit and delete are in the page's first row.
    test("puts the title beside the cover, the songs and the status below, and the actions above the card on the 1920px desktop", async ({ worker }) => {
        startBackend(worker);
        await page.viewport(1920, 1000);
        renderAlbumPage();

        const { card, title, cover, songs, status } = await findParts();
        expect(cover.width).toBe(160);
        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        expect(songs.top).toBeGreaterThanOrEqual(cover.bottom);
        expect(status.top).toBeGreaterThan(songs.bottom);
        const cardBox = card.getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit album" }).getBoundingClientRect();
        const deleteButton = screen.getByRole("button", { name: /^Delete/ }).getBoundingClientRect();
        expect(edit.bottom).toBeLessThan(cardBox.top);
        expect(deleteButton.left).toBeGreaterThanOrEqual(edit.right);
        expect(deleteButton.right).toBeCloseTo(cardBox.right, 0);
    });

    test("keeps the title beside the cover on the Moto g75", async ({ worker }) => {
        startBackend(worker);
        await page.viewport(432, 900);
        renderAlbumPage();

        const { title, cover } = await findParts();
        expect(title.left).toBeGreaterThanOrEqual(cover.right);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    test("fits the smallest phone without horizontal scrolling", async ({ worker }) => {
        startBackend(worker);
        await page.viewport(320, 640);
        renderAlbumPage();

        const { title, cover, songs } = await findParts();
        expect(title.top).toBeGreaterThanOrEqual(cover.bottom);
        expect(songs.top).toBeGreaterThan(title.bottom);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
