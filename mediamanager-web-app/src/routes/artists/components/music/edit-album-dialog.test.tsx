// Loads the real styles, so the field heights can be measured in the browser.
import "@/index.css";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { makeAlbum } from "@/testing/album-fixtures";
import type { AlbumDto } from "@/types/types";
import { EditAlbumDialog } from "./edit-album-dialog";

const mocks = vi.hoisted(() => ({
    updateAlbum: vi.fn(),
    deleteTrack: vi.fn(),
}));

vi.mock("@/hooks/useAlbums", () => ({
    useUpdateAlbum: () => ({ mutate: mocks.updateAlbum, reset: vi.fn(), isPending: false, isError: false }),
    useDeleteAlbum: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
    useDeleteTrack: () => ({ mutate: mocks.deleteTrack, isPending: false, isError: false }),
}));

beforeEach(() => {
    mocks.updateAlbum.mockReset();
    mocks.deleteTrack.mockReset();
});

async function openDialog(album: AlbumDto = makeAlbum({ artistId: 4, status: "listened" })) {
    const user = userEvent.setup();
    render(
        <EditAlbumDialog
            album={album}
            trigger={<Button>Edit album</Button>}
            onDeleted={vi.fn()}
        />,
    );
    await user.click(screen.getByRole("button", { name: "Edit album" }));
    await screen.findByRole("dialog", { name: "Edit album" });
    return user;
}

describe("EditAlbumDialog", () => {
    it("shows the date field and the selects at the same height", async () => {
        await openDialog();

        const dateHeight = screen.getByLabelText("Release date").getBoundingClientRect().height;
        const typeHeight = screen.getByRole("combobox", { name: "Type" }).getBoundingClientRect().height;

        // shadcn decides the height; an override on one field would make the form uneven.
        // toBeCloseTo: the dialog's open animation scales it, which leaves sub-pixel rounding.
        expect(dateHeight).toBeCloseTo(typeHeight, 1);
    });

    it("only sends the fields that changed", async () => {
        const user = await openDialog();

        await user.click(screen.getByRole("combobox", { name: "Type" }));
        await user.click(await screen.findByRole("option", { name: "EP" }));
        await user.click(screen.getByRole("button", { name: "Save album" }));

        expect(mocks.updateAlbum).toHaveBeenCalledWith({ id: 1, changes: { type: "ep" } }, expect.anything());
    });

    it("changes the status", async () => {
        const user = await openDialog();

        await user.click(screen.getByRole("combobox", { name: "Status" }));
        await user.click(await screen.findByRole("option", { name: "Listening" }));
        await user.click(screen.getByRole("button", { name: "Save album" }));

        expect(mocks.updateAlbum).toHaveBeenCalledWith({ id: 1, changes: { status: "listening" } }, expect.anything());
    });

    it("removes the exact release date when the field is cleared", async () => {
        const user = await openDialog();

        await user.clear(screen.getByLabelText("Release date"));
        await user.click(screen.getByRole("button", { name: "Save album" }));

        expect(mocks.updateAlbum).toHaveBeenCalledWith({ id: 1, changes: { releaseDate: null } }, expect.anything());
    });

    it("explains when YouTube only provided the year", async () => {
        await openDialog(makeAlbum({ releaseDate: null, releaseYear: 2023 }));

        expect(screen.getByText("YouTube only provided the year 2023.")).toBeInTheDocument();
    });

    it("closes without saving when nothing changed", async () => {
        const user = await openDialog();

        await user.click(screen.getByRole("button", { name: "Save album" }));

        expect(mocks.updateAlbum).not.toHaveBeenCalled();
        // With the real styles the dialog plays its close animation before it unmounts.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("asks before deleting a song", async () => {
        const user = await openDialog();
        const songs = screen.getByRole("list", { name: "Songs to edit" });

        await user.click(within(songs).getByRole("button", { name: "Delete Peer" }));
        expect(mocks.deleteTrack).not.toHaveBeenCalled();
        expect(screen.getByText("Delete this song?")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Delete song" }));

        expect(mocks.deleteTrack).toHaveBeenCalledWith({ albumId: 1, trackId: 2 });
    });

    it("keeps the song when deleting is cancelled", async () => {
        const user = await openDialog();

        await user.click(screen.getByRole("button", { name: "Delete Peer" }));
        await user.click(screen.getByRole("button", { name: "Keep song" }));

        expect(screen.queryByText("Delete this song?")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Delete Peer" })).toBeInTheDocument();
        expect(mocks.deleteTrack).not.toHaveBeenCalled();
    });
});
