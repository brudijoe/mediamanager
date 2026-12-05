import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { VideosGroupedByYearPage } from "./videos-grouped-by-year-page";
import { YearVideosPage } from "./year-videos-page";
import type { LinkDto } from "@/types/types";

const mocks = vi.hoisted(() => ({ useArtists: vi.fn(), useLinks: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
    useCreateArtist: () => ({ mutate: vi.fn(), reset: vi.fn() }),
    useUpdateArtist: () => ({ mutate: vi.fn(), reset: vi.fn() }),
}));
vi.mock("@/hooks/useLinks", () => ({ useLinks: mocks.useLinks }));

function video(id: number, title: string, publishedAt: string | null): LinkDto {
    return {
        id,
        url: `https://youtube.com/watch?v=${id}`,
        thumbnailUrl: null,
        refreshRemainingMs: 0,
        title,
        description: null,
        channelName: null,
        channelId: null,
        publishedAt,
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
        highlights: [],
        createdAt: "2026-03-01T00:00:00.000Z",
        // Saved recently on purpose: the grouping must ignore this date.
        updatedAt: "2026-03-01T00:00:00.000Z",
    };
}

function renderRoute(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route path="videos_by_year" element={<VideosGroupedByYearPage />} />
                    <Route path="videos_by_year/:year" element={<YearVideosPage />} />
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
    mocks.useLinks.mockReturnValue({
        data: [
            video(1, "Old video", "2023-05-10"),
            video(2, "Newer video", "2024-01-02"),
            video(3, "Undated video", null),
        ],
        isPending: false,
        isError: false,
    });
});

describe("videos grouped by publication year", () => {
    it("groups by publication year, newest first and unknown last", () => {
        renderRoute("/artists/triples/videos_by_year");

        const yearLinks = screen.getAllByRole("link").map((link) => link.textContent);
        expect(yearLinks).toEqual(["20241 video", "20231 video", "Unknown year1 video"]);
        expect(screen.queryByText("2026")).not.toBeInTheDocument();
    });

    it("shows only the videos published in the selected year", () => {
        renderRoute("/artists/triples/videos_by_year/2023");

        expect(screen.getByText("Old video")).toBeInTheDocument();
        expect(screen.queryByText("Newer video")).not.toBeInTheDocument();
    });

    it("opens the group of videos without a publication date", () => {
        renderRoute(`/artists/triples/videos_by_year/${encodeURIComponent("Unknown year")}`);

        expect(screen.getByText("Undated video")).toBeInTheDocument();
        expect(screen.getByText("Publication date unknown")).toBeInTheDocument();
    });
});
