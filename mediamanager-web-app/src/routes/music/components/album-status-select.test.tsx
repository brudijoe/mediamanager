import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { AlbumStatusSelect } from "./album-status-select";

const mocks = vi.hoisted(() => ({
    updateAlbum: { mutate: vi.fn(), isPending: false, isError: false, error: null },
    artists: [] as Array<{ id: number; name: string; genre: string | null; status: string }>,
}));

vi.mock("@/hooks/useAlbums", () => ({ useUpdateAlbum: () => mocks.updateAlbum }));
vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({ data: mocks.artists, isPending: false, isError: false }),
}));

beforeEach(() => {
    mocks.updateAlbum = { mutate: vi.fn(), isPending: false, isError: false, error: null };
    mocks.artists = [
        { id: 3, name: "aespa", genre: "K-Pop", status: "active" },
        { id: 4, name: "tripleS", genre: "K-Pop", status: "active" },
    ];
});

async function chooseStatus(user: ReturnType<typeof userEvent.setup>, status: string) {
    await user.click(screen.getByLabelText("Change status of <LOVE&POP> pt.1"));
    await user.click(await screen.findByRole("option", { name: status }));
}

describe("AlbumStatusSelect", () => {
    it("changes the status right away", async () => {
        const user = userEvent.setup();
        render(<AlbumStatusSelect album={makeAlbum({ status: "to-listen" })} />);

        await chooseStatus(user, "Listening");

        expect(mocks.updateAlbum.mutate).toHaveBeenCalledWith({ id: 1, changes: { status: "listening" } });
    });

    it("marks an album with an artist as listened without asking", async () => {
        const user = userEvent.setup();
        render(<AlbumStatusSelect album={makeAlbum({ artistId: 4 })} />);

        await chooseStatus(user, "Listened");

        expect(mocks.updateAlbum.mutate).toHaveBeenCalledWith({ id: 1, changes: { status: "listened" } });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("asks for the artist first and preselects the one YouTube Music shows", async () => {
        const user = userEvent.setup();
        render(<AlbumStatusSelect album={makeAlbum({ artistId: null })} />);

        await chooseStatus(user, "Listened");

        expect(mocks.updateAlbum.mutate).not.toHaveBeenCalled();
        expect(await screen.findByRole("dialog", { name: "Mark as listened" })).toBeInTheDocument();
        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveTextContent("tripleS");

        await user.click(screen.getByRole("button", { name: "Mark as listened" }));

        expect(mocks.updateAlbum.mutate).toHaveBeenCalledWith(
            { id: 1, changes: { status: "listened", artistId: 4 } },
            expect.anything(),
        );
    });

    it("requires choosing an artist when none matches", async () => {
        const user = userEvent.setup();
        render(<AlbumStatusSelect album={makeAlbum({ artistId: null, artistName: "Unknown artist" })} />);

        await chooseStatus(user, "Listened");

        const saveButton = await screen.findByRole("button", { name: "Mark as listened" });
        expect(saveButton).toBeDisabled();

        await user.click(screen.getByRole("combobox", { name: "Artist" }));
        await user.click(await screen.findByRole("option", { name: "aespa · K-Pop" }));
        await user.click(saveButton);

        expect(mocks.updateAlbum.mutate).toHaveBeenCalledWith(
            { id: 1, changes: { status: "listened", artistId: 3 } },
            expect.anything(),
        );
    });
});
