import { screen, waitFor } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { pickDate } from "@/testing/pick-date";
import { AlbumDetailPage } from "./album-detail-page";

const albums = [
    makeAlbum({
        artistId: 4,
        status: "listened",
        rating: 7.5,
        tracks: [
            makeTrack({ rating: 7 }),
            makeTrack({ id: 2, position: 2, title: "Peer", rating: 8 }),
            makeTrack({ id: 3, position: 3, title: "Skipped song", skipped: true }),
            makeTrack({ id: 4, position: 4, title: "Not heard yet" }),
        ],
    }),
    makeAlbum({ id: 2, artistId: 9, title: "Album of another artist" }),
];

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderAlbumPage(path = "/artists/triples/music/2026/1") {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<p>Artist page</p>} />
                    <Route path="music/:year/:albumId" element={<AlbumDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

// Starts the fake backend with tripleS and the albums.
function startBackend(worker: SetupWorker) {
    const backend = createAlbumBackend(albums);
    worker.use(...backend.handlers, artistsHandler([makeArtist()]));
    return backend;
}

describe("AlbumDetailPage", () => {
    test("shows the album with its own header instead of the artist's", async ({ worker }) => {
        startBackend(worker);
        renderAlbumPage();

        expect(await screen.findByRole("heading", { level: 1, name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "tripleS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples?tab=music");
        expect(screen.getByRole("button", { name: "Edit album" })).toBeInTheDocument();
    });

    test("shows release date, length, rating, status and songs", async ({ worker }) => {
        startBackend(worker);
        renderAlbumPage();

        expect(await screen.findByText("01.06.2026")).toBeInTheDocument();
        expect(screen.getByText("7 songs · 17 minutes")).toBeInTheDocument();
        expect(screen.getByText("7.5")).toBeInTheDocument();
        expect(screen.getByText("3/4 songs · 1 song skipped")).toBeInTheDocument();
        expect(screen.getByText("Listened")).toBeInTheDocument();
        expect(screen.getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
    });

    test("does not show an album of another artist", async ({ worker }) => {
        startBackend(worker);
        renderAlbumPage("/artists/triples/music/2026/2");

        expect(await screen.findByText("Album not found")).toBeInTheDocument();
    });

    test("shows a loading state", async ({ worker }) => {
        worker.use(http.get("/albums", () => delay("infinite")), artistsHandler([makeArtist()]));

        renderAlbumPage();

        expect(await screen.findByRole("status", { name: "Loading album" })).toBeInTheDocument();
    });

    test("follows a new release year in the URL after saving", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderAlbumPage();

        await user.click(await screen.findByRole("button", { name: "Edit album" }));
        await screen.findByRole("button", { name: "Release date" });
        await pickDate(user, "Release date", "2025-12-24");
        await user.click(screen.getByRole("button", { name: "Save album" }));

        await waitFor(() => expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/music/2025/1"));
        expect(backend.albums[0]).toMatchObject({ releaseDate: "2025-12-24", releaseYear: 2025 });
        expect(await screen.findByText("24.12.2025")).toBeInTheDocument();
    });

    test("goes back to the artist after deleting the album", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = renderAlbumPage();

        await user.click(await screen.findByRole("button", { name: "Edit album" }));
        await user.click(await screen.findByRole("button", { name: "Delete album" }));
        // The first click only asks; the second one deletes.
        expect(backend.albums).toHaveLength(2);
        await user.click(screen.getAllByRole("button", { name: "Delete album" }).at(-1)!);

        expect(await screen.findByText("Artist page")).toBeInTheDocument();
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples");
        expect(backend.albums.map((album) => album.id)).toEqual([2]);
    });
});
