import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { ImportedSongsPage } from "./imported-songs-page";

const albums = [
    makeAlbum({
        id: 1,
        status: "listened",
        artistId: 4,
        tracks: [
            makeTrack({ id: 1, title: "Rising", fromPc: true }),
            makeTrack({ id: 2, position: 2, title: "Beam" }),
            makeTrack({ id: 3, position: 3, title: "Colorful", fromPc: true, rating: 9 }),
        ],
    }),
    makeAlbum({
        id: 2,
        status: "listened",
        artistId: 5,
        artistName: "BTS",
        title: "ARIRANG",
        youtubeBrowseId: "MPREb_arirang",
        tracks: [makeTrack({ id: 4, albumId: 2, title: "SWIM", fromPc: true, performers: [{ artistId: 5, name: "BTS" }] })],
    }),
];

function renderPage(worker: SetupWorker, shownAlbums: AlbumDto[] = albums) {
    const backend = createAlbumBackend(shownAlbums);
    worker.use(artistsHandler([makeArtist(), makeArtist({ id: 5, name: "BTS" })]), ...backend.handlers);
    const rendered = renderWithQueryClient(<MemoryRouter><ImportedSongsPage /></MemoryRouter>);
    return { ...rendered, backend };
}

async function songRows() {
    return within(await screen.findByRole("list", { name: "Imported songs" })).getAllByRole("listitem");
}

describe("ImportedSongsPage", () => {
    test("lists only unrated songs from the PC, by artist, with links to artist and album", async ({ worker }) => {
        renderPage(worker);

        const rows = await songRows();
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveTextContent("SWIM");
        expect(rows[1]).toHaveTextContent("Rising");
        expect(within(rows[0]).getByRole("link", { name: "BTS" })).toHaveAttribute("href", "/artists/bts");
        expect(within(rows[0]).getByRole("link", { name: "ARIRANG" })).toHaveAttribute("href", "/artists/bts/music/2026/2");
        expect(within(screen.getByRole("navigation", { name: "breadcrumb" })).getByRole("link", { name: "Music" }))
            .toHaveAttribute("href", "/music");
    });

    test("keeps a song in the list after rating it, so a wrong tap can be corrected", async ({ worker }) => {
        const { user, backend } = renderPage(worker);
        await songRows();

        await user.click(screen.getByRole("combobox", { name: "Rating for SWIM" }));
        await user.click(await screen.findByRole("option", { name: "7" }));

        await waitFor(() => expect(screen.getByRole("combobox", { name: "Rating for SWIM" })).toHaveTextContent("7"));
        expect(backend.albums[1].tracks[0].rating).toBe(7);
        expect(await songRows()).toHaveLength(2);
    });

    test("finds songs by title, album or artist", async ({ worker }) => {
        const { user } = renderPage(worker);
        await songRows();
        const search = screen.getByRole("searchbox", { name: "Search songs" });

        await user.type(search, "triples");
        expect(await songRows()).toHaveLength(1);
        expect(screen.getByText("Rising")).toBeInTheDocument();

        await user.clear(search);
        await user.type(search, "nothing like this");
        expect(screen.getByText("No songs match your search")).toBeInTheDocument();
    });

    test("says when every imported song is rated", async ({ worker }) => {
        renderPage(worker, [makeAlbum({ tracks: [makeTrack({ fromPc: true, rating: 8 })] })]);

        expect(await screen.findByText("All imported songs are rated")).toBeInTheDocument();
    });

    test("shows at the song when its rating could not be saved", async ({ worker }) => {
        const { user } = renderPage(worker);
        worker.use(http.patch("/albums/{id}/tracks/{trackId}", ({ response }) => response(503).json({ error: "Database is offline" })));
        const rows = await songRows();

        await user.click(screen.getByRole("combobox", { name: "Rating for SWIM" }));
        await user.click(await screen.findByRole("option", { name: "7" }));

        expect(await within(rows[0]).findByRole("alert")).toHaveTextContent("Database is offline");
    });
});
