// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect } from "vitest";
import type { SetupWorker } from "msw/browser";
import { createArtistBackend, makeArtist, makeMember } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistBrowser } from "./artist-browser";

function startBackend(worker: SetupWorker) {
    worker.use(
        ...createArtistBackend([makeArtist({ id: 1, name: "tripleS", members: [makeMember({ id: 1, name: "ChaeYeon" })] })]).handlers,
    );
}

describe("ArtistBrowser layout", () => {
    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    test.for([432, 1920])("keeps the heading, the search and the filters in one row at %i px", async (width, { worker }) => {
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

        const heading = screen.getByRole("heading", { name: "Artists 1" }).getBoundingClientRect();
        expect(search.left).toBeGreaterThan(heading.right);
        expect(heading.top).toBeLessThan(search.bottom);
        expect(heading.bottom).toBeGreaterThan(search.top);
        expect(filters.left).toBeGreaterThan(search.right);
        // The input inside the field has no border, so compare with the field around it.
        const searchField = screen.getByRole("searchbox", { name: "Search artists" }).parentElement!.getBoundingClientRect();
        expect(filters.height).toBe(searchField.height);
        expect(filters.top).toBeLessThan(search.bottom);
        expect(filters.bottom).toBeGreaterThan(search.top);
    });

    test.for([1024, 1920])("makes the heading and the search together as wide as a card at %i px", async (width, { worker }) => {
        startBackend(worker);
        await page.viewport(width, 900);
        renderWithQueryClient(
            <MemoryRouter>
                <ArtistBrowser />
            </MemoryRouter>,
        );

        const card = (await screen.findByRole("link", { name: "Open tripleS" })).getBoundingClientRect();
        const searchField = screen.getByRole("searchbox", { name: "Search artists" }).parentElement!.getBoundingClientRect();

        const heading = screen.getByRole("heading", { name: "Artists 1" }).getBoundingClientRect();
        expect(heading.left).toBeCloseTo(card.left, 0);
        expect(searchField.left).toBeGreaterThan(heading.right);
        expect(searchField.right).toBeCloseTo(card.right, 0);
    });
});
