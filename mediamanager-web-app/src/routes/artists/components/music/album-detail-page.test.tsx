import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import type { AlbumDto } from "@/types/types";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { AlbumDetailPage } from "./album-detail-page";

type MutateOptions = { onSuccess?: (result: unknown) => void };

const mocks = vi.hoisted(() => ({
    albums: { data: [] as AlbumDto[] | undefined, isPending: false, isError: false },
    updateAlbum: vi.fn(),
    deleteAlbum: vi.fn(),
}));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({
        data: [{ id: 4, name: "tripleS", genre: "K-Pop", status: "active", members: [], youtubeChannels: [] }],
        isPending: false,
        isError: false,
    }),
    useCreateArtist: () => ({}),
    useUpdateArtist: () => ({}),
}));
vi.mock("@/hooks/useAlbums", () => ({
    useAlbums: () => mocks.albums,
    useUpdateAlbum: () => ({ mutate: mocks.updateAlbum, reset: vi.fn(), isPending: false, isError: false }),
    useDeleteAlbum: () => ({ mutate: mocks.deleteAlbum, isPending: false, isError: false }),
    useDeleteTrack: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
    useRateTrack: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderAlbumPage(path = "/artists/triples/music/2026/1") {
    return render(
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

beforeEach(() => {
    mocks.updateAlbum.mockReset();
    mocks.deleteAlbum.mockReset();
    mocks.albums = {
        data: [
            makeAlbum({
                artistId: 4,
                status: "listened",
                rating: 7.5,
                tracks: [makeTrack({ rating: 7 }), makeTrack({ id: 2, position: 2, title: "Peer", rating: 8 })],
            }),
            makeAlbum({ id: 2, artistId: 9, title: "Album of another artist" }),
        ],
        isPending: false,
        isError: false,
    };
});

describe("AlbumDetailPage", () => {
    it("shows the album with its own header instead of the artist's", () => {
        renderAlbumPage();

        expect(screen.getByRole("heading", { level: 1, name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "tripleS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples?tab=music");
        expect(screen.getByRole("button", { name: "Edit album" })).toBeInTheDocument();
    });

    it("shows release date, length, rating, status and songs", () => {
        renderAlbumPage();

        expect(screen.getByText("01.06.2026")).toBeInTheDocument();
        expect(screen.getByText("7 songs · 17 minutes")).toBeInTheDocument();
        expect(screen.getByText("7.5/10")).toBeInTheDocument();
        expect(screen.getByText("Listened")).toBeInTheDocument();
        expect(screen.getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
    });

    it("does not show an album of another artist", () => {
        renderAlbumPage("/artists/triples/music/2026/2");

        expect(screen.getByText("Album not found")).toBeInTheDocument();
    });

    it("shows a loading state", () => {
        mocks.albums = { data: undefined, isPending: true, isError: false };

        renderAlbumPage();

        expect(screen.getByRole("status", { name: "Loading album" })).toBeInTheDocument();
    });

    it("follows a new release year in the URL after saving", async () => {
        mocks.updateAlbum.mockImplementation((_input: unknown, options: MutateOptions) =>
            options.onSuccess?.(makeAlbum({ artistId: 4, releaseDate: "2025-12-24", releaseYear: 2025 })));
        const user = userEvent.setup();
        renderAlbumPage();

        await user.click(screen.getByRole("button", { name: "Edit album" }));
        const dateInput = await screen.findByLabelText("Release date");
        await user.clear(dateInput);
        await user.type(dateInput, "2025-12-24");
        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(mocks.updateAlbum).toHaveBeenCalledWith(
            { id: 1, changes: { releaseDate: "2025-12-24" } },
            expect.anything(),
        );
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/music/2025/1");
    });

    it("goes back to the artist after deleting the album", async () => {
        mocks.deleteAlbum.mockImplementation((_id: number, options: MutateOptions) => options.onSuccess?.(undefined));
        const user = userEvent.setup();
        renderAlbumPage();

        await user.click(screen.getByRole("button", { name: "Edit album" }));
        await user.click(await screen.findByRole("button", { name: "Delete album" }));
        // The first click only asks; the second one deletes.
        expect(mocks.deleteAlbum).not.toHaveBeenCalled();
        await user.click(screen.getAllByRole("button", { name: "Delete album" }).at(-1)!);

        expect(mocks.deleteAlbum).toHaveBeenCalledWith(1, expect.anything());
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples");
        expect(screen.getByText("Artist page")).toBeInTheDocument();
    });
});
