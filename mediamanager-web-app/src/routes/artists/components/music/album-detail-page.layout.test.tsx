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

/** The title, the facts and the songs, all in one card like on the Listening card. */
async function findParts() {
    const title = await screen.findByRole("heading", { level: 1 });
    const card = title.closest('[data-slot="card"]')!;
    return {
        card,
        facts: within(card as HTMLElement).getByText("Released").closest("dl")!.getBoundingClientRect(),
        songs: within(card as HTMLElement).getByRole("list", { name: /^Songs of/ }).getBoundingClientRect(),
    };
}

function startBackend(worker: SetupWorker) {
    worker.use(...createAlbumBackend([makeAlbum({ artistId: 4 })]).handlers, artistsHandler([makeArtist()]));
}

describe("AlbumDetailPage layout", () => {
    test("puts the songs right of the facts in the same card from 1024px", async ({ worker }) => {
        await page.viewport(1024, 800);
        startBackend(worker);
        renderAlbumPage();

        const { card, facts, songs } = await findParts();
        const cover = within(card as HTMLElement).getByRole("img", { name: /^No cover for/ }).getBoundingClientRect();
        expect(cover.width).toBe(160);
        expect(songs.left).toBeGreaterThanOrEqual(facts.right);
        expect(songs.top).toBeLessThan(facts.bottom);
        // The first song row starts flush with the cover, like the facts do.
        const firstPlayLink = within(card as HTMLElement).getAllByRole("link", { name: /^Play / })[0].getBoundingClientRect();
        expect(firstPlayLink.top).toBe(cover.top);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // A wider screen only widens the song rows; the facts and the gap to the songs stay the same.
    test("keeps the facts beside the cover, their width, and the gap to the songs on a wider screen", async ({ worker }) => {
        startBackend(worker);
        await page.viewport(1024, 800);
        renderAlbumPage();
        const narrow = await findParts();
        const cover = within(narrow.card as HTMLElement).getByRole("img", { name: /^No cover for/ }).getBoundingClientRect();

        await page.viewport(1536, 800);
        const wide = await findParts();

        // Beside the cover, not below it.
        expect(narrow.facts.left).toBeGreaterThan(cover.right);
        expect(wide.facts.width).toBe(narrow.facts.width);
        expect(narrow.songs.left - narrow.facts.right).toBe(24);
        expect(wide.songs.left - wide.facts.right).toBe(24);
        expect(wide.songs.width).toBeGreaterThan(narrow.songs.width);
    });

    test("puts the songs below the facts below 1024px", async ({ worker }) => {
        await page.viewport(768, 800);
        startBackend(worker);
        renderAlbumPage();

        const { facts, songs } = await findParts();
        expect(songs.top).toBeGreaterThanOrEqual(facts.bottom);
    });

    test("fits the smallest phone without horizontal scrolling", async ({ worker }) => {
        await page.viewport(320, 640);
        startBackend(worker);
        renderAlbumPage();

        const { facts, songs } = await findParts();
        expect(songs.top).toBeGreaterThanOrEqual(facts.bottom);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
