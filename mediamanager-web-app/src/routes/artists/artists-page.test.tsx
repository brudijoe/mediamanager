import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend } from "@/testing/msw/artists";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistsPage } from "./artists-page";

describe("ArtistsPage", () => {
    test("does not offer to add artists, because they are imported from kprofiles", async ({ worker }) => {
        worker.use(
            ...createArtistBackend([]).handlers,
            ...createVideoBackend([]).handlers,
            ...createAlbumBackend([]).handlers,
        );
        renderWithQueryClient(<MemoryRouter><ArtistsPage /></MemoryRouter>);

        // Wait until the artists are loaded, so the missing button is not just still loading.
        expect(await screen.findByText("No artists in this category yet.")).toBeInTheDocument();
        expect(screen.getByRole("tablist", { name: "Artist gender filters" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /add artist/i })).not.toBeInTheDocument();
    });
});
