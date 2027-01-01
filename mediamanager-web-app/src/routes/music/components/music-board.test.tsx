import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { MusicBoard } from "./music-board";

const albums = [
    makeAlbum({ id: 1, status: "listening", rating: 7.5 }),
    makeAlbum({ id: 2, status: "to-listen", title: "<ASSEMBLE25>", releaseDate: null, releaseYear: 2025 }),
    makeAlbum({ id: 3, status: "listened", title: "Already listened", artistId: 4 }),
];

describe("MusicBoard", () => {
    test("shows Listening and To-Listen at once, each with its count", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const listening = await screen.findByRole("region", { name: "Listening 1" });
        const toListen = screen.getByRole("region", { name: "To-Listen 1" });
        expect(within(listening).getByTestId("album-card-1")).toBeInTheDocument();
        expect(within(toListen).getByTestId("album-card-2")).toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    test("offers Add album below the last album to listen to", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const toListen = await screen.findByRole("region", { name: "To-Listen 1" });
        const addButton = within(toListen).getByRole("button", { name: "Add album" });
        const lastCard = within(toListen).getByTestId("album-card-2");
        expect(lastCard.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByRole("button", { name: "Add album" })).toHaveLength(1);
    });

    test("offers Add album in the empty state when no album is open", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([]).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Add album" }));

        expect(await screen.findByRole("dialog", { name: "Add an album" })).toBeInTheDocument();
    });

    test("shows an empty state in the column that has no albums", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([makeAlbum({ id: 2, status: "to-listen" })]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const listening = await screen.findByRole("region", { name: "Listening 0" });
        expect(within(listening).getByText("Not listening to anything")).toBeInTheDocument();
    });

    test("shows an empty state when nothing is left to listen to", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([makeAlbum({ id: 1, status: "listening" })]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const toListen = await screen.findByRole("region", { name: "To-Listen 0" });
        expect(within(toListen).getByText("No music to listen to yet")).toBeInTheDocument();
    });

    test("shows the details and songs of albums being listened to", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const card = await screen.findByTestId("album-card-1");
        expect(within(card).getByRole("heading", { name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(within(card).getByText("Album")).toBeInTheDocument();
        expect(card).toHaveTextContent("01.06.2026");
        expect(card).toHaveTextContent("7 songs");
        expect(card).toHaveTextContent("17 minutes");
        expect(within(card).getByLabelText("Music rating 7.5")).toBeInTheDocument();
        expect(card).not.toHaveTextContent("Rating:");
        expect(within(card).getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
    });

    test("puts the albums of an artist into one card that leads to the artist page", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([
            // No artist saved yet: the backend finds the artist by the name from YouTube Music.
            makeAlbum({ id: 1, title: "First", artistName: "TRIPLES", matchedArtistId: 4 }),
            makeAlbum({ id: 2, title: "Second" }),
            makeAlbum({ id: 3, title: "Third", status: "to-listen" }),
            makeAlbum({ id: 4, title: "Fourth", status: "to-listen" }),
        ]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        for (const [name, titles] of [["Listening 2", ["First", "Second"]], ["To-Listen 2", ["Third", "Fourth"]]] as const) {
            const region = within(await screen.findByRole("region", { name }));
            const artist = region.getByRole("heading", { level: 3 });
            expect(within(artist).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
            expect(region.getByText("2 releases")).toBeInTheDocument();
            expect(region.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toEqual(titles);
        }
    });

    test("shows the name from YouTube Music without a link for an artist that is not saved", async ({ worker }) => {
        worker.use(artistsHandler([]), ...createAlbumBackend([makeAlbum({ id: 1, artistName: "ARTMS" })]).handlers);
        const { queryClient } = renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        expect(await screen.findByRole("heading", { level: 3, name: "ARTMS" })).toBeInTheDocument();
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(screen.queryByRole("link", { name: "ARTMS" })).not.toBeInTheDocument();
    });

    test("shows no rating and no rating counter before the album has a rating", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([makeAlbum({ id: 1, status: "listening" })]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const card = await screen.findByTestId("album-card-1");
        expect(card).not.toHaveTextContent("Rating:");
        expect(card).not.toHaveTextContent("Not rated");
        expect(card).not.toHaveTextContent("Rated:");
    });

    test("shows albums to listen to as short rows with type and date, without songs", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const card = await screen.findByTestId("album-card-2");
        expect(within(card).getByRole("heading", { name: "<ASSEMBLE25>" })).toBeInTheDocument();
        expect(within(card).getByText("Album")).toBeInTheDocument();
        expect(card).toHaveTextContent("2025");
        // Song count, length and rating follow in Listening.
        expect(card).not.toHaveTextContent("7 songs");
        expect(card).not.toHaveTextContent("17 minutes");
        expect(card).not.toHaveTextContent("Rating");
        expect(within(card).queryByRole("table")).not.toBeInTheDocument();
    });

    test("never lists listened albums, they belong to the artist page", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await screen.findByTestId("album-card-1");
        expect(screen.queryByText("Already listened")).not.toBeInTheDocument();
    });

    test("shows one empty state when no album is open", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        expect(await screen.findByText("No albums yet")).toBeInTheDocument();
    });

    test("shows loading cards while albums load", async ({ worker }) => {
        worker.use(http.get("/albums", () => delay("infinite")));
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        expect(screen.getByRole("status", { name: "Loading albums" })).toBeInTheDocument();
    });

    test("deletes an album after asking and reloads the list", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Delete <LOVE&POP> pt.1" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this album?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete album" }));

        // Only a reloaded list can know that the backend deleted the album.
        expect(await screen.findByText("Not listening to anything")).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test("keeps the album and the dialog open when deleting fails", async ({ worker }) => {
        // The first matching handler answers, so this one wins over the normal delete.
        worker.use(
            http.delete("/albums/{id}", ({ response }) =>
                response(503).json({ error: "Database is offline" })),
            ...createAlbumBackend(albums).handlers,
            artistsHandler([makeArtist()]),
        );
        const { user } = renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Delete <LOVE&POP> pt.1" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this album?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete album" }));

        expect(await within(dialog).findByRole("alert")).toHaveTextContent("Database is offline");
        expect(screen.getByTestId("album-card-1")).toBeInTheDocument();
    });

    test("moves an album to the other column when its status changes", async ({ worker }) => {
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await user.click(await screen.findByLabelText("Change status of <LOVE&POP> pt.1"));
        await user.click(await screen.findByRole("option", { name: "To-Listen" }));

        const toListen = await screen.findByRole("region", { name: "To-Listen 2" });
        expect(within(toListen).getByTestId("album-card-1")).toBeInTheDocument();
    });

    test("leads to the imported songs that are not rated yet, also when no album is open", async ({ worker }) => {
        const listened = makeAlbum({
            status: "listened",
            artistId: 4,
            tracks: [
                makeTrack({ fromPc: true }),
                makeTrack({ id: 2, fromPc: true }),
                makeTrack({ id: 3, fromPc: true, rating: 9 }),
                makeTrack({ id: 4 }),
            ],
        });
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([listened]).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        const link = await screen.findByRole("link", { name: "Imported (2 songs to rate)" });
        expect(link).toHaveAttribute("href", "/music/imported");
    });

    test("shows no link to imported songs once all are rated", async ({ worker }) => {
        const albumsWithRatedImport = [makeAlbum({ tracks: [makeTrack({ fromPc: true, rating: 9 })] })];
        worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend(albumsWithRatedImport).handlers);
        renderWithQueryClient(<MemoryRouter><MusicBoard /></MemoryRouter>);

        await screen.findByRole("region", { name: "Listening 1" });
        expect(screen.queryByRole("link", { name: /^Imported/ })).not.toBeInTheDocument();
    });
});
