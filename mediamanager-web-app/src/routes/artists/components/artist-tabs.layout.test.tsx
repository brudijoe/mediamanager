// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistTabs } from "./artist-tabs";

describe("ArtistTabs layout", () => {
    // Every page keeps the same gap below its tab row (32px, like Videos and Music),
    // and the search sits close above its list, like on the artist detail page.
    test("keeps the search as far below the tabs as the content on other pages", async ({ worker }) => {
        worker.use(...createArtistBackend([makeArtist({ id: 1, name: "tripleS" })]).handlers);
        renderWithQueryClient(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        await screen.findByRole("link", { name: "Open tripleS" });
        const toolbar = screen.getByRole("tablist").parentElement!;
        const search = screen.getByRole("searchbox", { name: "Search artists" }).parentElement!;
        const panel = screen.getByRole("tabpanel");

        const gapBelowTabs = search.getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom;
        const gapBelowSearch = panel.getBoundingClientRect().top - search.getBoundingClientRect().bottom;
        expect(gapBelowTabs).toBe(32);
        expect(gapBelowSearch).toBe(12);
    });
});
