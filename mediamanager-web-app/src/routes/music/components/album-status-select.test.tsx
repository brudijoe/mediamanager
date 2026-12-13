import { screen, waitFor } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import type { SetupWorker } from "msw/browser";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { AlbumStatusSelect } from "./album-status-select";

const artists = [
    makeArtist({ id: 3, name: "aespa" }),
    makeArtist({ id: 4, name: "tripleS" }),
];

async function chooseStatus(user: ReturnType<typeof userEvent.setup>, status: string) {
    await user.click(screen.getByLabelText("Change status of <LOVE&POP> pt.1"));
    await user.click(await screen.findByRole("option", { name: status }));
}

// Starts the fake backend with this one album and renders its status select.
function renderStatusSelect(worker: SetupWorker, album: AlbumDto) {
    const backend = createAlbumBackend([album]);
    worker.use(...backend.handlers, artistsHandler(artists));
    const { user } = renderWithQueryClient(<AlbumStatusSelect album={album} />);
    return { backend, user };
}

describe("AlbumStatusSelect", () => {
    test("changes the status right away", async ({ worker }) => {
        const { backend, user } = renderStatusSelect(worker, makeAlbum({ status: "to-listen" }));

        await chooseStatus(user, "Listening");

        await waitFor(() => expect(backend.albums[0].status).toBe("listening"));
    });

    test("marks an album with an artist as listened without asking", async ({ worker }) => {
        const { backend, user } = renderStatusSelect(worker, makeAlbum({ artistId: 4 }));

        await chooseStatus(user, "Listened");

        await waitFor(() => expect(backend.albums[0].status).toBe("listened"));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    test("asks for the artist first and preselects the one YouTube Music shows", async ({ worker }) => {
        const { backend, user } = renderStatusSelect(worker, makeAlbum({ artistId: null }));

        await chooseStatus(user, "Listened");

        expect(await screen.findByRole("dialog", { name: "Mark as listened" })).toBeInTheDocument();
        expect(backend.albums[0].status).toBe("listening");
        await waitFor(() => expect(screen.getByRole("combobox", { name: "Artist" })).toHaveTextContent("tripleS"));

        await user.click(screen.getByRole("button", { name: "Mark as listened" }));

        await waitFor(() => expect(backend.albums[0]).toMatchObject({ status: "listened", artistId: 4 }));
    });

    test("requires choosing an artist when none matches", async ({ worker }) => {
        const { backend, user } = renderStatusSelect(
            worker,
            makeAlbum({ artistId: null, artistName: "Unknown artist" }),
        );

        await chooseStatus(user, "Listened");

        const saveButton = await screen.findByRole("button", { name: "Mark as listened" });
        expect(saveButton).toBeDisabled();

        // The artist select stays disabled until the artists have loaded.
        const artistSelect = screen.getByRole("combobox", { name: "Artist" });
        await waitFor(() => expect(artistSelect).toBeEnabled());
        await user.click(artistSelect);
        await user.click(await screen.findByRole("option", { name: "aespa · K-Pop" }));
        await user.click(saveButton);

        await waitFor(() => expect(backend.albums[0]).toMatchObject({ status: "listened", artistId: 3 }));
    });
});
