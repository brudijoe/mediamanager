import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import type { AlbumDto } from "@/types/types";
import { AlbumList } from "./album-list";

const mocks = vi.hoisted(() => ({
    albums: { data: [] as AlbumDto[] | undefined, isPending: false, isError: false },
}));

const idleMutation = { mutate: vi.fn(), isPending: false, isError: false, error: null };
vi.mock("@/hooks/useAlbums", () => ({
    useAlbums: () => mocks.albums,
    useUpdateAlbum: () => idleMutation,
    useDeleteAlbum: () => idleMutation,
    useRateTrack: () => idleMutation,
}));
vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({ data: [], isPending: false, isError: false }),
}));

beforeEach(() => {
    mocks.albums = {
        data: [
            makeAlbum({ id: 1, status: "listening", rating: 7.5 }),
            makeAlbum({ id: 2, status: "to-listen", title: "<ASSEMBLE25>", releaseDate: null, releaseYear: 2025 }),
            makeAlbum({ id: 3, status: "listened", title: "Already listened", artistId: 4 }),
        ],
        isPending: false,
        isError: false,
    };
});

describe("AlbumList", () => {
    it("shows the details and songs of albums being listened to", () => {
        render(<AlbumList status="listening" />);

        const card = screen.getByTestId("album-card-1");
        expect(within(card).getByRole("heading", { name: "<LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(card).toHaveTextContent("tripleS");
        expect(card).toHaveTextContent("Album");
        expect(card).toHaveTextContent("01.06.2026");
        expect(card).toHaveTextContent("7 songs · 17 minutes");
        expect(card).toHaveTextContent("Rating: 7.5/10");
        expect(within(card).getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).toBeInTheDocument();
        expect(screen.queryByTestId("album-card-2")).not.toBeInTheDocument();
    });

    it("shows albums to listen to without songs", () => {
        render(<AlbumList status="to-listen" />);

        const card = screen.getByTestId("album-card-2");
        expect(card).toHaveTextContent("<ASSEMBLE25>");
        // Only the year is known for this album.
        expect(card).toHaveTextContent("tripleS · 2025");
        expect(within(card).queryByRole("list")).not.toBeInTheDocument();
    });

    it("never lists listened albums, they belong to the artist page", () => {
        render(<AlbumList status="listening" />);

        expect(screen.queryByText("Already listened")).not.toBeInTheDocument();
    });

    it("shows an empty state", () => {
        mocks.albums = { data: [], isPending: false, isError: false };

        render(<AlbumList status="to-listen" />);

        expect(screen.getByText("No albums yet")).toBeInTheDocument();
    });

    it("shows loading and error states", () => {
        mocks.albums = { data: undefined, isPending: true, isError: false };
        const { unmount } = render(<AlbumList status="listening" />);
        expect(screen.getByRole("status", { name: "Loading albums" })).toBeInTheDocument();
        unmount();

        mocks.albums = { data: undefined, isPending: false, isError: true };
        render(<AlbumList status="listening" />);
        expect(screen.getByRole("alert")).toHaveTextContent("The albums could not be loaded.");
    });
});
