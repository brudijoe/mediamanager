import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { describe, expect } from "vitest";
import { Button } from "@/components/ui/button";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { EditAlbumDialog } from "./edit-album-dialog";

const defaultAlbum = makeAlbum({ artistId: 4, status: "listened" });

// Starts the fake backend with the album and opens its edit dialog.
async function openDialog(worker: SetupWorker, album: AlbumDto = defaultAlbum) {
    const backend = createAlbumBackend([album]);
    // Notes every album change, then lets the fake backend save it.
    const sentChanges: unknown[] = [];
    worker.use(
        http.patch("/albums/{id}", async ({ request }) => {
            sentChanges.push(await request.clone().json());
            return undefined;
        }),
        ...backend.handlers,
    );
    const { user } = renderWithQueryClient(
        <EditAlbumDialog
            album={album}
            trigger={<Button>Edit album</Button>}
        />,
    );
    await user.click(screen.getByRole("button", { name: "Edit album" }));
    await screen.findByRole("dialog", { name: "Edit album" });
    return { backend, sentChanges, user };
}

describe("EditAlbumDialog", () => {
    test("only sends the fields that changed", async ({ worker }) => {
        const { backend, sentChanges, user } = await openDialog(worker);

        await user.click(screen.getByRole("combobox", { name: "Type" }));
        await user.click(await screen.findByRole("option", { name: "EP" }));
        await user.click(screen.getByRole("button", { name: "Save album" }));

        await waitFor(() => expect(backend.albums[0].type).toBe("ep"));
        expect(sentChanges).toEqual([{ type: "ep" }]);
    });

    test("removes the exact release date when the field is cleared", async ({ worker }) => {
        const { backend, user } = await openDialog(worker);

        await user.click(screen.getByRole("button", { name: "Release date" }));
        await user.click(await screen.findByRole("button", { name: "Clear date" }));
        await user.click(screen.getByRole("button", { name: "Save album" }));

        await waitFor(() => expect(backend.albums[0].releaseDate).toBeNull());
    });

    test("explains when YouTube only provided the year", async ({ worker }) => {
        await openDialog(worker, makeAlbum({ releaseDate: null, releaseYear: 2023 }));

        expect(screen.getByText("YouTube only provided the year 2023.")).toBeInTheDocument();
    });

    test("closes without saving when nothing changed", async ({ worker }) => {
        const { sentChanges, user } = await openDialog(worker);

        await user.click(screen.getByRole("button", { name: "Save album" }));

        // With the real styles the dialog plays its close animation before it unmounts.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(sentChanges).toEqual([]);
    });

    test("asks before deleting a song", async ({ worker }) => {
        const { backend, user } = await openDialog(worker);
        const songs = screen.getByRole("list", { name: "Songs to edit" });
        const songTitles = () => backend.albums[0].tracks.map((track) => track.title);

        await user.click(within(songs).getByRole("button", { name: "Delete Peer" }));
        expect(screen.getByText("Delete this song?")).toBeInTheDocument();
        expect(songTitles()).toContain("Peer");

        await user.click(screen.getByRole("button", { name: "Delete song" }));

        await waitFor(() => expect(songTitles()).toEqual(["Sad Girls Schemin'"]));
    });

    test("shows Deleting… while a song is being deleted", async ({ worker }) => {
        const { user } = await openDialog(worker);
        let requestArrived = false;
        worker.use(http.delete("/albums/{id}/tracks/{trackId}", async () => {
            requestArrived = true;
            await delay("infinite");
        }));

        await user.click(screen.getByRole("button", { name: "Delete Peer" }));
        await user.click(screen.getByRole("button", { name: "Delete song" }));

        expect(await screen.findByRole("button", { name: "Deleting…" })).toBeDisabled();
        // Else the request could arrive in the next test and delete there.
        await waitFor(() => expect(requestArrived).toBe(true));
    });

    test("keeps the song when deleting is cancelled", async ({ worker }) => {
        const { backend, user } = await openDialog(worker);

        await user.click(screen.getByRole("button", { name: "Delete Peer" }));
        await user.click(screen.getByRole("button", { name: "Keep song" }));

        expect(screen.queryByText("Delete this song?")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Delete Peer" })).toBeInTheDocument();
        expect(backend.albums[0].tracks).toHaveLength(2);
    });
});
