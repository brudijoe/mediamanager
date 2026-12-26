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
    test("offers to add the first artist", async ({ worker }) => {
        worker.use(
            ...createArtistBackend([]).handlers,
            ...createVideoBackend([]).handlers,
            ...createAlbumBackend([]).handlers,
        );
        renderWithQueryClient(<MemoryRouter><ArtistsPage /></MemoryRouter>);

        expect(await screen.findByText("No artists yet")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add artist" })).toBeInTheDocument();
    });
});
