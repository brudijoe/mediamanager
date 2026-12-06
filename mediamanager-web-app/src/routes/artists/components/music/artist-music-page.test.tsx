import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import type { AlbumDto } from "@/types/types";
import { ArtistMusicPage } from "./artist-music-page";

const mocks = vi.hoisted(() => ({
    albums: { data: [] as AlbumDto[] | undefined, isPending: false, isError: false },
}));

vi.mock("@/hooks/useAlbums", () => ({
    useAlbums: () => mocks.albums,
    useDiscography: () => ({ data: [], isPending: false, isError: false }),
    useCreateAlbum: () => ({ mutateAsync: vi.fn() }),
}));

const artist = { id: 4, name: "tripleS", genre: "K-Pop", members: [], youtubeChannels: [] };

function renderMusicPage() {
    return render(
        <MemoryRouter>
            <Routes>
                {/* ArtistMusicPage reads the artist from the layout's outlet context. */}
                <Route element={<Outlet context={artist} />}>
                    <Route index element={<ArtistMusicPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    mocks.albums = {
        data: [
            makeAlbum({
                id: 1,
                artistId: 4,
                // YouTube spells the artist differently; the links must still use our artist.
                artistName: "tripleS (트리플에스)",
                status: "listened",
                rating: 9,
                tracks: [
                    makeTrack({ id: 11, position: 1, title: "Girls Never Die", rating: 10 }),
                    makeTrack({ id: 12, position: 2, title: "Dimension", rating: 9 }),
                    makeTrack({ id: 13, position: 3, title: "Unrated", rating: null }),
                ],
            }),
            makeAlbum({ id: 2, artistId: 4, title: "ASSEMBLE24", releaseDate: "2024-08-01", releaseYear: 2024, status: "listened" }),
            // Not part of the discography: still listening, or another artist.
            makeAlbum({ id: 3, artistId: 4, title: "Still listening", status: "listening" }),
            makeAlbum({ id: 4, artistId: 9, title: "Other artist", status: "listened" }),
        ],
        isPending: false,
        isError: false,
    };
});

describe("ArtistMusicPage", () => {
    it("groups the listened releases by year and links them to the album page", async () => {
        const user = userEvent.setup();
        renderMusicPage();

        expect(screen.getByRole("button", { name: "2026 releases (1)" })).toBeInTheDocument();
        expect(screen.queryByText("Still listening")).not.toBeInTheDocument();
        expect(screen.queryByText("Other artist")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "2024 releases (1)" }));
        const releases = screen.getByRole("list", { name: "tripleS releases from 2024" });
        expect(within(releases).getByRole("link", { name: /ASSEMBLE24/ }))
            .toHaveAttribute("href", "/artists/triples/music/2024/2");
    });

    it("shows the 10/10 songs first and more with the filter", async () => {
        const user = userEvent.setup();
        renderMusicPage();

        await user.click(screen.getByRole("tab", { name: "Songs" }));
        const songs = screen.getByRole("list", { name: "Best songs of tripleS" });
        expect(within(songs).getByText("Girls Never Die")).toBeInTheDocument();
        expect(within(songs).queryByText("Dimension")).not.toBeInTheDocument();
        expect(within(songs).getByRole("link", { name: "<LOVE&POP> pt.1 · 2026" }))
            .toHaveAttribute("href", "/artists/triples/music/2026/1");
        expect(within(songs).getByRole("link", { name: "Play Girls Never Die on YouTube Music" }))
            .toHaveAttribute("href", expect.stringContaining("music.youtube.com/watch?v=gFyymeY7-7A"));

        await user.click(screen.getByRole("combobox", { name: "Minimum rating" }));
        await user.click(await screen.findByRole("option", { name: "All" }));

        const allSongs = screen.getByRole("list", { name: "Best songs of tripleS" });
        expect(within(allSongs).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
            expect.stringContaining("Girls Never Die"),
            expect.stringContaining("Dimension"),
        ]);
    });

    it("keeps opened years open when switching to Songs and back", async () => {
        const user = userEvent.setup();
        renderMusicPage();

        await user.click(screen.getByRole("button", { name: "2024 releases (1)" }));
        await user.click(screen.getByRole("tab", { name: "Songs" }));
        await user.click(screen.getByRole("tab", { name: "Releases" }));

        expect(screen.getByRole("list", { name: "tripleS releases from 2024" })).toBeVisible();
    });

    it("shows the import on Releases and the song filter on Songs", async () => {
        const user = userEvent.setup();
        renderMusicPage();

        expect(screen.getByRole("button", { name: "Import releases" })).toBeInTheDocument();
        expect(screen.queryByRole("combobox", { name: "Minimum rating" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Songs" }));
        expect(screen.getByRole("combobox", { name: "Minimum rating" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Import releases" })).not.toBeInTheDocument();
    });

    it("shows empty states without listened releases", async () => {
        mocks.albums = { data: [makeAlbum({ artistId: 4, status: "listening" })], isPending: false, isError: false };
        const user = userEvent.setup();
        renderMusicPage();

        expect(screen.getByText("No listened releases of tripleS yet")).toBeInTheDocument();
        await user.click(screen.getByRole("tab", { name: "Songs" }));
        expect(screen.getByText("No songs with this rating yet")).toBeInTheDocument();
    });

    it("shows loading and error states", () => {
        mocks.albums = { data: undefined, isPending: true, isError: false };
        const { unmount } = renderMusicPage();
        expect(screen.getByRole("status", { name: "Loading music" })).toBeInTheDocument();
        unmount();

        mocks.albums = { data: undefined, isPending: false, isError: true };
        renderMusicPage();
        expect(screen.getByRole("alert")).toHaveTextContent("The music could not be loaded.");
    });
});
