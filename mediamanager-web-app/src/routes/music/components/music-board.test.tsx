import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { AlbumList } from "./album-list";

const albums = [
    makeAlbum({ id: 1, status: "listening", rating: 7.5 }),
    makeAlbum({ id: 2, status: "to-listen", title: "<ASSEMBLE25>", releaseDate: null, releaseYear: 2025 }),
    makeAlbum({ id: 3, status: "listened", title: "Already listened", artistId: 4 }),
];

describe("AlbumList", () => {
    test("shows the details and songs of albums being listened to", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<AlbumList status="listening" />);

        const card = await screen.findByTestId("album-card-1");
        expect(within(card).getByRole("heading", { name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(card).toHaveTextContent("tripleS");
        expect(card).toHaveTextContent("Type: Album");
        expect(card).toHaveTextContent("01.06.2026");
        expect(card).toHaveTextContent("7 songs · 17 minutes");
        expect(card).toHaveTextContent("Rating: 7.5");
        expect(within(card).getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(screen.queryByTestId("album-card-2")).not.toBeInTheDocument();
    });

    test("counts skipped songs as done in the rating counter", async ({ worker }) => {
        worker.use(...createAlbumBackend([makeAlbum({ id: 1, status: "listening" })]).handlers);
        const { user } = renderWithQueryClient(<AlbumList status="listening" />);

        const card = await screen.findByTestId("album-card-1");
        expect(card).toHaveTextContent("0/2 rated");

        await user.click(within(card).getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "Skip" }));

        await waitFor(() => expect(card).toHaveTextContent("1/2 rated"));
    });

    test("shows albums to listen to without songs", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<AlbumList status="to-listen" />);

        const card = await screen.findByTestId("album-card-2");
        expect(card).toHaveTextContent("<ASSEMBLE25>");
        // Only the year is known for this album.
        expect(card).toHaveTextContent("tripleS · 2025");
        expect(within(card).queryByRole("list")).not.toBeInTheDocument();
    });

    test("never lists listened albums, they belong to the artist page", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<AlbumList status="listening" />);

        await screen.findByTestId("album-card-1");
        expect(screen.queryByText("Already listened")).not.toBeInTheDocument();
    });

    test("shows an empty state", async ({ worker }) => {
        worker.use(...createAlbumBackend([]).handlers);
        renderWithQueryClient(<AlbumList status="to-listen" />);

        expect(await screen.findByText("No albums yet")).toBeInTheDocument();
    });

    test("shows loading cards while albums load", async ({ worker }) => {
        worker.use(http.get("/albums", () => delay("infinite")));
        renderWithQueryClient(<AlbumList status="listening" />);

        expect(screen.getByRole("status", { name: "Loading albums" })).toBeInTheDocument();
    });

    test("deletes an album after asking and reloads the list", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<AlbumList status="listening" />);

        await user.click(await screen.findByRole("button", { name: "Delete <LOVE&POP> pt.1" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this album?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete album" }));

        // Only a reloaded list can know that the backend deleted the album.
        expect(await screen.findByText("No albums yet")).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test("keeps the album and the dialog open when deleting fails", async ({ worker }) => {
        // The first matching handler answers, so this one wins over the normal delete.
        worker.use(
            http.delete("/albums/{id}", ({ response }) =>
                response(503).json({ error: "Database is offline" })),
            ...createAlbumBackend(albums).handlers,
        );
        const { user } = renderWithQueryClient(<AlbumList status="listening" />);

        await user.click(await screen.findByRole("button", { name: "Delete <LOVE&POP> pt.1" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this album?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete album" }));

        expect(await within(dialog).findByRole("alert")).toHaveTextContent("Database is offline");
        expect(screen.getByTestId("album-card-1")).toBeInTheDocument();
    });

    test("moves an album to another tab when its status changes", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<AlbumList status="listening" />);

        await user.click(await screen.findByLabelText("Change status of <LOVE&POP> pt.1"));
        await user.click(await screen.findByRole("option", { name: "To-Listen" }));

        expect(await screen.findByText("No albums yet")).toBeInTheDocument();
    });
});
