import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { VideoDetailPage } from "./video-detail-page";
import { HighlightDetailPage } from "./highlight-detail-page";
import type { LinkDto, VideoHighlightDto } from "@/types/types";

const mocks = vi.hoisted(() => ({ useArtists: vi.fn(), useLinks: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
    useCreateArtist: () => ({ mutate: vi.fn(), reset: vi.fn() }),
    useUpdateArtist: () => ({ mutate: vi.fn(), reset: vi.fn() }),
}));
vi.mock("@/hooks/useLinks", () => ({ useLinks: mocks.useLinks }));

function highlight(id: number, description: string): VideoHighlightDto {
    return {
        id,
        linkId: 1,
        description,
        positionSeconds: 30,
        keywords: [],
        members: [],
        createdAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-03-01T00:00:00.000Z",
    };
}

const video: LinkDto = {
    id: 1,
    url: "https://youtube.com/watch?v=1",
    thumbnailUrl: null,
    refreshRemainingMs: 0,
    title: "Stage video",
    description: null,
    channelName: null,
    channelId: null,
    publishedAt: "2023-05-10",
    englishSubtitles: null,
    subtitleCheckedAt: null,
    subtitleCheckFailed: false,
    positionSeconds: null,
    durationSeconds: null,
    rating: 8,
    status: "watched",
    artistId: 1,
    artistName: "tripleS",
    artistGenre: "K-Pop",
    isCollaboration: false,
    keywords: [],
    members: [],
    highlights: [highlight(10, "First highlight"), highlight(11, "Second highlight")],
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
};

// Same routes as in App.tsx, so the test fails if the links point elsewhere.
function renderRoute(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
                    <Route path="videos/:year/:videoId/highlights/:highlightId" element={<HighlightDetailPage />} />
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
    mocks.useLinks.mockReturnValue({ data: [video], isPending: false, isError: false });
});

describe("video detail routes", () => {
    it("links highlights of a video below the videos route", async () => {
        renderRoute("/artists/triples/videos/2023/1");

        expect(screen.getByText("Stage video")).toBeInTheDocument();
        await userEvent.setup().click(screen.getByText("Highlights (2)"));

        const highlightLink = screen.getByRole("link", { name: /First highlight/ });
        expect(highlightLink).toHaveAttribute("href", "/artists/triples/videos/2023/1/highlights/10");
    });

    it("links back to the video and to other highlights below the videos route", () => {
        renderRoute("/artists/triples/videos/2023/1/highlights/10");

        expect(screen.getByRole("link", { name: "Back to video" }))
            .toHaveAttribute("href", "/artists/triples/videos/2023/1");
        expect(screen.getByRole("link", { name: /Second highlight/ }))
            .toHaveAttribute("href", "/artists/triples/videos/2023/1/highlights/11");
    });
});
