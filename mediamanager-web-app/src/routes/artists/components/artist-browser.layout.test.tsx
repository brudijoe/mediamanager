// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect } from "vitest";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistBrowser } from "./artist-browser";

describe("ArtistBrowser layout", () => {
    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    test.for([320, 1024])("keeps the search and the filters in one row at %i px", async (width, { worker }) => {
        await page.viewport(width, 900);
        worker.use(...createArtistBackend([makeArtist({ id: 1, name: "tripleS" })]).handlers);
        renderWithQueryClient(
            <MemoryRouter>
                <ArtistBrowser />
            </MemoryRouter>,
        );

        await screen.findByRole("link", { name: "Open tripleS" });
        const search = screen.getByRole("searchbox", { name: "Search artists" }).getBoundingClientRect();
        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();

        expect(filters.left).toBeGreaterThan(search.right);
        expect(filters.top).toBeLessThan(search.bottom);
        expect(filters.bottom).toBeGreaterThan(search.top);
    });
});
