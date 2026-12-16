import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { MusicBoard } from "./music-board";

const albums = [
    makeAlbum({ id: 1, status: "listening", rating: 7.5 }),
    makeAlbum({ id: 2, status: "to-listen", title: "<ASSEMBLE25>", releaseDate: null, releaseYear: 2025 }),
    makeAlbum({ id: 3, status: "listened", title: "Already listened", artistId: 4 }),
];

/** The value of a fact row (DetailRow) in a card, e.g. "Album" for "Type". */
function factOf(card: HTMLElement, label: string) {
    return within(card).getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
}

describe("MusicBoard", () => {
    test("shows Listening and To-Listen at once, each with its count", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MusicBoard />);

        const listening = await screen.findByRole("region", { name: "Listening 1" });
        const toListen = screen.getByRole("region", { name: "To-Listen 1" });
        expect(within(listening).getByTestId("album-card-1")).toBeInTheDocument();
        expect(within(toListen).getByTestId("album-card-2")).toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    test("offers Add music below the last album to listen to", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MusicBoard />);

        const toListen = await screen.findByRole("region", { name: "To-Listen 1" });
        const addButton = within(toListen).getByRole("button", { name: "Add music" });
        const lastCard = within(toListen).getByTestId("album-card-2");
        expect(lastCard.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByRole("button", { name: "Add music" })).toHaveLength(1);
    });

    test("offers Add music in the empty state when no album is open", async ({ worker }) => {
        worker.use(...createAlbumBackend([]).handlers);
        const { user } = renderWithQueryClient(<MusicBoard />);

        await user.click(await screen.findByRole("button", { name: "Add music" }));

        expect(await screen.findByRole("dialog", { name: "Add an album" })).toBeInTheDocument();
    });

    test("shows an empty state in the column that has no albums", async ({ worker }) => {
        worker.use(...createAlbumBackend([makeAlbum({ id: 2, status: "to-listen" })]).handlers);
        renderWithQueryClient(<MusicBoard />);

        const listening = await screen.findByRole("region", { name: "Listening 0" });
        expect(within(listening).getByText("Not listening to anything")).toBeInTheDocument();
    });

    test("shows an empty state when nothing is left to listen to", async ({ worker }) => {
        worker.use(...createAlbumBackend([makeAlbum({ id: 1, status: "listening" })]).handlers);
        renderWithQueryClient(<MusicBoard />);

        const toListen = await screen.findByRole("region", { name: "To-Listen 0" });
        expect(within(toListen).getByText("No music to listen to yet")).toBeInTheDocument();
    });

    test("shows the details and songs of albums being listened to", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MusicBoard />);

        const card = await screen.findByTestId("album-card-1");
        expect(within(card).getByRole("heading", { name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(card).toHaveTextContent("tripleS");
        expect(factOf(card, "Type")).toBe("Album");
        expect(card).toHaveTextContent("01.06.2026");
        expect(factOf(card, "Songs")).toBe("7");
        expect(factOf(card, "Length")).toBe("17 minutes");
        expect(factOf(card, "Rating")).toBe("7.5");
        // The status select at the bottom already shows the status.
        expect(within(card).queryByText("Status", { selector: "dt" })).not.toBeInTheDocument();
        expect(within(card).getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
    });

    test("counts skipped songs as done in the rating counter", async ({ worker }) => {
        worker.use(...createAlbumBackend([makeAlbum({ id: 1, status: "listening" })]).handlers);
        const { user } = renderWithQueryClient(<MusicBoard />);

        const card = await screen.findByTestId("album-card-1");
        expect(factOf(card, "Rated")).toBe("0/2 songs");

        await user.click(within(card).getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "Skip" }));

        await waitFor(() => expect(factOf(card, "Rated")).toBe("1/2 songs · 1 song skipped"));
    });

    test("shows albums to listen to with short facts and without songs", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MusicBoard />);

        const card = await screen.findByTestId("album-card-2");
        expect(card).toHaveTextContent("<ASSEMBLE25>");
        expect(within(card).getByText("tripleS")).toBeInTheDocument();
        // Only the year is known for this album.
        expect(factOf(card, "Released")).toBe("2025");
        expect(factOf(card, "Songs")).toBe("7");
        // The status select already shows the status.
        expect(within(card).queryByText("Status")).not.toBeInTheDocument();
        // Length and ratings follow on the Listening card.
        expect(within(card).queryByText("Length")).not.toBeInTheDocument();
        expect(within(card).queryByText("Rated")).not.toBeInTheDocument();
        expect(within(card).queryByRole("list")).not.toBeInTheDocument();
    });

    test("never lists listened albums, they belong to the artist page", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        renderWithQueryClient(<MusicBoard />);

        await screen.findByTestId("album-card-1");
        expect(screen.queryByText("Already listened")).not.toBeInTheDocument();
    });

    test("shows one empty state when no album is open", async ({ worker }) => {
        worker.use(...createAlbumBackend([]).handlers);
        renderWithQueryClient(<MusicBoard />);

        expect(await screen.findByText("No albums yet")).toBeInTheDocument();
    });

    test("shows loading cards while albums load", async ({ worker }) => {
        worker.use(http.get("/albums", () => delay("infinite")));
        renderWithQueryClient(<MusicBoard />);

        expect(screen.getByRole("status", { name: "Loading albums" })).toBeInTheDocument();
    });

    test("deletes an album after asking and reloads the list", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<MusicBoard />);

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
        );
        const { user } = renderWithQueryClient(<MusicBoard />);

        await user.click(await screen.findByRole("button", { name: "Delete <LOVE&POP> pt.1" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this album?" });
        await user.click(within(dialog).getByRole("button", { name: "Delete album" }));

        expect(await within(dialog).findByRole("alert")).toHaveTextContent("Database is offline");
        expect(screen.getByTestId("album-card-1")).toBeInTheDocument();
    });

    test("moves an album to the other column when its status changes", async ({ worker }) => {
        worker.use(...createAlbumBackend(albums).handlers);
        const { user } = renderWithQueryClient(<MusicBoard />);

        await user.click(await screen.findByLabelText("Change status of <LOVE&POP> pt.1"));
        await user.click(await screen.findByRole("option", { name: "To-Listen" }));

        const toListen = await screen.findByRole("region", { name: "To-Listen 2" });
        expect(within(toListen).getByTestId("album-card-1")).toBeInTheDocument();
    });
});
