// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect } from "vitest";
import type { SetupWorker } from "msw/browser";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist, makeMember } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistBrowser } from "./artist-browser";

// The artist cards count each artist's videos and releases, so they load both lists too.
function startBackend(worker: SetupWorker) {
    worker.use(
        ...createArtistBackend([makeArtist({ id: 1, name: "tripleS", members: [makeMember({ id: 1, name: "ChaeYeon" })] })]).handlers,
        ...createVideoBackend([]).handlers,
        ...createAlbumBackend([]).handlers,
    );
}

describe("ArtistBrowser layout", () => {
    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    test.for([320, 1024])("keeps the search and the filters in one row at %i px", async (width, { worker }) => {
        // The backend first: resizing takes a moment, in which the page of the test before may still ask for data.
        startBackend(worker);
        await page.viewport(width, 900);
        renderWithQueryClient(
            <MemoryRouter>
                <ArtistBrowser />
            </MemoryRouter>,
        );

        await screen.findByRole("link", { name: "Open tripleS" });
        const search = screen.getByRole("searchbox", { name: "Search artists" }).getBoundingClientRect();
        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();

        expect(filters.left).toBeGreaterThan(search.right);
        // The input inside the field has no border, so compare with the field around it.
        const searchField = screen.getByRole("searchbox", { name: "Search artists" }).parentElement!.getBoundingClientRect();
        expect(filters.height).toBe(searchField.height);
        expect(filters.top).toBeLessThan(search.bottom);
        expect(filters.bottom).toBeGreaterThan(search.top);
    });

    // Half the page from sm:, a third from lg:, so it does not stretch across the desktop.
    test.for([640, 1024, 1920])("makes the search as wide as an artist card at %i px", async (width, { worker }) => {
        // The backend first: resizing takes a moment, in which the page of the test before may still ask for data.
        startBackend(worker);
        await page.viewport(width, 900);
        renderWithQueryClient(
            <MemoryRouter>
                <ArtistBrowser />
            </MemoryRouter>,
        );

        const card = (await screen.findByRole("link", { name: "Open tripleS" })).getBoundingClientRect();
        const searchField = screen.getByRole("searchbox", { name: "Search artists" }).parentElement!.getBoundingClientRect();

        expect(searchField.left).toBeCloseTo(card.left, 0);
        expect(searchField.width).toBeCloseTo(card.width, 0);
    });
});
