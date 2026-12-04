import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { ArtistMusicPage } from "../music/artist-music-page";

const mocks = vi.hoisted(() => ({ useArtists: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({ useArtists: mocks.useArtists }));
vi.mock("@/hooks/useLinks", () => ({
    useLinks: () => ({ data: [], isPending: false, isError: false }),
    useDeleteLink: () => ({}),
    useUpdateLinkDetails: () => ({}),
    useSaveVideoHighlight: () => ({}),
    useDeleteVideoHighlight: () => ({}),
}));

function renderRoute(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<ArtistDetailPage />} />
                    <Route path="videos" element={<ArtistVideosPage />} />
                    <Route path="music" element={<ArtistMusicPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    mocks.useArtists.mockReturnValue({
        data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [], youtubeChannels: [] }],
        isPending: false,
        isError: false,
    });
});

describe("ArtistDetailLayout", () => {
    it.each(["/artists/triples", "/artists/tripleS"])("renders the artist at %s", (path) => {
        renderRoute(path);

        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    it("navigates to the videos route", () => {
        const { unmount } = renderRoute("/artists/triples/videos");
        expect(screen.getByText("No watched videos found for tripleS")).toBeInTheDocument();
        unmount();
    });

    it("shows music in its tab without an extra navigation button", async () => {
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: "Music" }));
        expect(screen.getByText("Music management coming soon...")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "View All Music" })).not.toBeInTheDocument();
    });

    it("keeps the existing music route available", () => {
        renderRoute("/artists/triples/music");
        expect(screen.getByText("Browse tripleS's music organized by year")).toBeInTheDocument();
    });

    it("shows loading and errors instead of claiming the artist is missing", () => {
        mocks.useArtists.mockReturnValue({ isPending: true, isError: false });
        const { rerender } = renderRoute("/artists/triples");
        expect(screen.getByRole("status")).toHaveTextContent("Loading artists");

        mocks.useArtists.mockReturnValue({ isPending: false, isError: true });
        rerender(
            <MemoryRouter initialEntries={["/artists/triples"]}>
                <Routes>
                    <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />} />
                </Routes>
            </MemoryRouter>,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Artists could not be loaded");
    });
});
