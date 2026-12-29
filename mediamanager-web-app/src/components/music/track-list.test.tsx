import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { MemoryRouter } from "react-router";
import type { SetupWorker } from "msw/browser";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { TrackList } from "./track-list";

// The ratings of an album as the fake backend has them now.
function savedRatings(backend: ReturnType<typeof createAlbumBackend>) {
    return backend.albums[0].tracks.map((track) => track.rating);
}

/** The song table inside a router (artist links), with tripleS as a saved artist. */
function renderTrackList(worker: SetupWorker, album: AlbumDto) {
    worker.use(artistsHandler([makeArtist()]));
    return renderWithQueryClient(<MemoryRouter><TrackList album={album} /></MemoryRouter>);
}

describe("TrackList", () => {
    test("shows the column headers like on Spotify", async ({ worker }) => {
        renderTrackList(worker, makeAlbum());

        const headers = within(screen.getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("columnheader");
        expect(headers.map((header) => header.textContent)).toEqual(["#", "Title", "Artist", "Duration", "Rating", "Play"]);
    });

    test("shows number, title, artist and duration of each song", async ({ worker }) => {
        renderTrackList(worker, makeAlbum());

        // The first row holds the column headers.
        const songs = within(screen.getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("row").slice(1);
        expect(songs).toHaveLength(2);
        const cells = within(songs[0]).getAllByRole("cell");
        expect(cells[0]).toHaveTextContent("1");
        expect(cells[1]).toHaveTextContent("Sad Girls Schemin'");
        expect(cells[2]).toHaveTextContent("tripleS");
        expect(cells[3]).toHaveTextContent("2:42");
        expect(songs[1]).toHaveTextContent("1:01");
    });

    test("links the artist of each song to the artist page", async ({ worker }) => {
        renderTrackList(worker, makeAlbum());

        const songs = within(screen.getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("row").slice(1);
        // Hidden on phones, the artist sits below the title there; both lead to the same page.
        const links = await within(songs[0]).findAllByRole("link", { name: "tripleS" });
        expect(links[0]).toHaveAttribute("href", "/artists/triples");
    });

    test("names the guests of a song, without a link when they are not saved", async ({ worker }) => {
        renderTrackList(worker, makeAlbum({
            tracks: [makeTrack({
                title: "Duet (feat. AKRIILA)",
                performers: [{ artistId: 4, name: "tripleS" }, { artistId: null, name: "AKRIILA" }],
            })],
        }));

        const song = within(screen.getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("row")[1];
        expect(within(song).getAllByRole("cell")[2]).toHaveTextContent("tripleS, AKRIILA");
        expect(within(song).queryByRole("link", { name: "AKRIILA" })).not.toBeInTheDocument();
    });

    test("marks the songs that have an official music video", async ({ worker }) => {
        renderTrackList(worker, makeAlbum({
            tracks: [makeTrack(), makeTrack({ id: 2, position: 2, title: "Baby Flower", hasMusicVideo: true })],
        }));

        const songs = within(screen.getByRole("table", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("row").slice(1);
        expect(within(songs[0]).queryByText("(music video)")).not.toBeInTheDocument();
        expect(within(songs[1]).getByText("(music video)")).toBeInTheDocument();
        expect(within(songs[1]).getByTitle("Music video")).toBeInTheDocument();
    });

    test("plays a song on YouTube Music inside its album", async ({ worker }) => {
        renderTrackList(worker, makeAlbum());

        const playLink = screen.getByRole("link", { name: "Play Sad Girls Schemin' on YouTube Music" });
        expect(playLink).toHaveAttribute(
            "href",
            "https://music.youtube.com/watch?v=gFyymeY7-7A&list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo",
        );
        expect(playLink).toHaveAttribute("target", "_blank");
    });

    test("saves a rating for a song", async ({ worker }) => {
        const album = makeAlbum();
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderTrackList(worker, album);

        await user.click(screen.getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "9" }));

        await waitFor(() => expect(savedRatings(backend)).toEqual([null, 9]));
    });

    test("removes a rating again", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ rating: 8 })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderTrackList(worker, album);

        expect(screen.getByLabelText("Rating for Sad Girls Schemin'")).toHaveTextContent("8");
        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "–" }));

        await waitFor(() => expect(savedRatings(backend)).toEqual([null]));
    });

    test("skips a song instead of rating it", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ rating: 4 })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderTrackList(worker, album);

        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "Skip" }));

        await waitFor(() => expect(backend.albums[0].tracks[0]).toMatchObject({ rating: null, skipped: true }));
    });

    test("shows a skipped song as Skip and rates it again", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ skipped: true })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderTrackList(worker, album);

        expect(screen.getByLabelText("Rating for Sad Girls Schemin'")).toHaveTextContent("Skip");
        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "7" }));

        await waitFor(() => expect(backend.albums[0].tracks[0]).toMatchObject({ rating: 7, skipped: false }));
    });

    test("shows a song from the PC as Imported until it is rated", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ fromPc: true }), makeTrack({ id: 2, position: 2, title: "Peer" })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderTrackList(worker, album);

        const rating = screen.getByRole("combobox", { name: "Rating for Sad Girls Schemin'" });
        expect(rating).toHaveTextContent("Imported");
        expect(screen.getByRole("combobox", { name: "Rating for Peer" })).toHaveTextContent("–");

        await user.click(rating);
        await user.click(await screen.findByRole("option", { name: "9" }));

        await waitFor(() => expect(savedRatings(backend)).toEqual([9, null]));
    });

    test("no longer calls a rated or skipped song Imported", async ({ worker }) => {
        renderTrackList(worker, makeAlbum({
            tracks: [
                makeTrack({ fromPc: true, rating: 8 }),
                makeTrack({ id: 2, position: 2, title: "Peer", fromPc: true, skipped: true }),
            ],
        }));

        expect(screen.getByRole("combobox", { name: "Rating for Sad Girls Schemin'" })).toHaveTextContent("8");
        expect(screen.getByRole("combobox", { name: "Rating for Peer" })).toHaveTextContent("Skip");
    });

    test("shows when a rating could not be saved", async ({ worker }) => {
        worker.use(http.patch("/albums/{id}/tracks/{trackId}", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })));
        const { user } = renderTrackList(worker, makeAlbum());

        await user.click(screen.getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "9" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
    });
});
