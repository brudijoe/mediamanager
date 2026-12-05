import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { ArtistMusicPage } from "../music/artist-music-page";
import { MemberDetailPage } from "../members/member-detail-page";
import type { LinkDto } from "@/types/types";

const mocks = vi.hoisted(() => ({ useArtists: vi.fn(), useLinks: vi.fn() }));

vi.mock("@/hooks/useArtists", () => ({ useArtists: mocks.useArtists }));
vi.mock("@/hooks/useLinks", () => ({
    useLinks: mocks.useLinks,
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
                    <Route path="members/:memberId" element={<MemberDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    mocks.useLinks.mockReturnValue({ data: [], isPending: false, isError: false });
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

    it("shows the video table when a year is expanded in the Videos tab", async () => {
        mocks.useLinks.mockReturnValue({ data: [{
            id: 21,
            url: "https://youtube.com/watch?v=example",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            title: "Video",
            description: "Video description",
            channelName: "tripleS",
            channelId: null,
            publishedAt: "2026-01-01T00:00:00.000Z",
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
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }], isPending: false, isError: false });
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        expect(screen.getByRole("table", { name: "tripleS videos from 2026" })).toBeInTheDocument();
        expect(screen.getByText("Video description")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Show details for Video" })).toBeInTheDocument();

        const openVideo = screen.getByRole("button", { name: "Open Video on YouTube" });
        expect(openVideo.querySelector("svg")).toHaveClass("lucide-circle-play");
        expect(screen.queryByRole("button", { name: "Play Video" })).not.toBeInTheDocument();
        await user.click(openVideo);
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
            .toHaveAttribute("href", "https://youtube.com/watch?v=example");
        expect(screen.getByRole("button", { name: "Show details for Video", hidden: true }))
            .toHaveAttribute("aria-expanded", "false");
    });

    it("shows music in its tab without an extra navigation button", async () => {
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: "Music" }));
        expect(screen.getByText("Music management coming soon...")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "View All Music" })).not.toBeInTheDocument();
    });

    it("shows member highlights in the video highlight layout and plays their saved timestamp", async () => {
        const member = { id: 22, name: "YeonJi", status: "active" as const, aliases: [], artistName: "tripleS" };
        const otherMember = { ...member, id: 23, name: "Other" };
        const video: LinkDto = {
            id: 21,
            url: "https://youtube.com/watch?v=example&t=10",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            title: "Video",
            description: "Video description",
            channelName: "tripleS",
            channelId: null,
            publishedAt: "2026-01-01",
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
            members: [member, otherMember],
            highlights: [{
                id: 10,
                linkId: 21,
                description: "Funny Face",
                positionSeconds: 532,
                keywords: ["funny"],
                members: [member, otherMember],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            }, {
                id: 11,
                linkId: 21,
                description: "Other highlight",
                positionSeconds: 20,
                keywords: [],
                members: [otherMember],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            }],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        };
        mocks.useArtists.mockReturnValue({
            data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [member], youtubeChannels: [] }],
            isPending: false,
            isError: false,
        });
        mocks.useLinks.mockReturnValue({ data: [video], isPending: false, isError: false });
        const user = userEvent.setup();
        const { unmount } = renderRoute("/artists/triples/members/22");

        const year = screen.getByRole("button", { name: "2026 (1 highlights)" });
        await user.click(year);
        const highlight = screen.getByRole("listitem");
        expect(within(highlight).getByText("Funny Face")).toBeInTheDocument();
        expect(within(highlight).getByText("YeonJi, Other")).toBeInTheDocument();
        expect(within(highlight).getByText("funny")).toBeInTheDocument();
        expect(within(highlight).getByText("08:52")).toBeInTheDocument();
        expect(within(highlight).getByRole("link", { name: "Video" }))
            .toHaveAttribute("href", "/artists/triples/videos_by_year/2026/21/highlights/10");
        expect(screen.queryByText("Other highlight")).not.toBeInTheDocument();
        expect(within(highlight).queryByRole("button", { name: /edit|delete/i })).not.toBeInTheDocument();

        await user.click(within(highlight).getByRole("button", { name: "Open Funny Face at 08:52 on YouTube" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
            .toHaveAttribute("href", "https://youtube.com/watch?v=example&t=532");
        expect(within(dialog).queryByLabelText("Timestamp")).not.toBeInTheDocument();

        unmount();
        renderRoute("/artists/triples");
        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        await user.click(screen.getByRole("button", { name: "Show details for Video" }));
        const videoHighlights = screen.getByRole("region", { name: "Video highlights" });
        expect(within(videoHighlights).getByText("Funny Face")).toBeInTheDocument();
        expect(within(videoHighlights).getByText("YeonJi, Other")).toBeInTheDocument();
        expect(within(videoHighlights).getByText("funny")).toBeInTheDocument();
        expect(within(videoHighlights).getByText("08:52")).toBeInTheDocument();
        expect(within(videoHighlights).getByRole("button", { name: "Edit highlight Funny Face" })).toBeInTheDocument();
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
