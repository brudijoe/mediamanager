import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { ArtistMusicPage } from "../music/artist-music-page";
import { MemberDetailPage } from "../members/member-detail-page";
import { KeywordDetailPage } from "../keywords/keyword-detail-page";
import type { LinkDto } from "@/types/types";

const mocks = vi.hoisted(() => ({ useArtists: vi.fn(), useLinks: vi.fn(), updateArtist: vi.fn(), updateMember: vi.fn() }));

vi.mock("@/hooks/useAlbums", () => ({
    useAlbums: () => ({ data: [], isPending: false, isError: false }),
    useDiscography: () => ({ data: [], isPending: false, isError: false }),
    useCreateAlbum: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
    useUpdateArtist: () => ({ mutate: mocks.updateArtist, reset: vi.fn(), isPending: false, isError: false }),
    useUpdateMember: () => ({ mutate: mocks.updateMember, isPending: false }),
}));
vi.mock("@/hooks/useLinks", () => ({
    useLinks: mocks.useLinks,
    useDeleteLink: () => ({}),
    useUpdateLinkDetails: () => ({}),
    useSaveVideoHighlight: () => ({}),
    useDeleteVideoHighlight: () => ({}),
}));

function CurrentPath() {
    const location = useLocation();
    return (
        <>
            <p data-testid="current-path">{location.pathname}</p>
            <p data-testid="current-search">{location.search}</p>
        </>
    );
}

function renderRoute(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<ArtistDetailPage />} />
                    <Route path="videos" element={<ArtistVideosPage />} />
                    <Route path="music" element={<ArtistMusicPage />} />
                    <Route path="members/:memberSlug" element={<MemberDetailPage />} />
                    <Route path="keywords/:keyword" element={<KeywordDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    mocks.useLinks.mockReturnValue({ data: [], isPending: false, isError: false });
    mocks.useArtists.mockReturnValue({
        data: [{ id: 1, name: "tripleS", genre: "K-Pop", gender: "female", status: "active", members: [], youtubeChannels: [] }],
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

    it("shows an edit button instead of back or delete buttons", () => {
        renderRoute("/artists/triples");

        expect(screen.getByRole("button", { name: "Edit artist" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /back/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    });

    it("edits the artist with a prefilled form and follows the new name in the URL", async () => {
        mocks.updateArtist.mockImplementation((_input, options) => {
            options.onSuccess({ id: 1, name: "tripleS Renamed", genre: "K-Pop", gender: "female" });
        });
        const user = userEvent.setup();
        renderRoute("/artists/triples/videos");

        await user.click(screen.getByRole("button", { name: "Edit artist" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Artist name *");
        expect(nameInput).toHaveValue("tripleS");
        expect(within(dialog).getByLabelText("Genre")).toHaveValue("K-Pop");

        await user.clear(nameInput);
        await user.type(nameInput, "tripleS Renamed");
        await user.click(within(dialog).getByRole("button", { name: "Save" }));

        expect(mocks.updateArtist).toHaveBeenCalledWith(
            { id: 1, name: "tripleS Renamed", genre: "K-Pop", gender: "female", status: "active" },
            expect.anything(),
        );
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples-renamed/videos");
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
            playableInEmbed: null,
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

    it("shows all videos of every year in one box above the years", async () => {
        const baseVideo = {
            url: "https://youtube.com/watch?v=example",
            thumbnailUrl: null,
            refreshRemainingMs: 0,
            channelName: "tripleS",
            channelId: null,
            englishSubtitles: null,
            subtitleCheckedAt: null,
            subtitleCheckFailed: false,
            playableInEmbed: null,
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
        };
        mocks.useLinks.mockReturnValue({ data: [
            { ...baseVideo, id: 31, title: "New", description: "New video", publishedAt: "2026-03-01T00:00:00.000Z" },
            { ...baseVideo, id: 32, title: "Old", description: "Old video", publishedAt: "2024-03-01T00:00:00.000Z" },
            { ...baseVideo, id: 33, title: "Planned", description: "Not watched", status: "planned", publishedAt: "2025-03-01T00:00:00.000Z" },
        ], isPending: false, isError: false });
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        // "All videos" comes first, then the years from newest to oldest.
        const boxNames = screen.getAllByRole("button", { name: /videos \(\d+\)$/ })
            .map((button) => button.getAttribute("aria-label"));
        expect(boxNames).toEqual(["All videos (2)", "2026 videos (1)", "2024 videos (1)"]);

        await user.click(screen.getByRole("button", { name: "All videos (2)" }));
        const table = screen.getByRole("table", { name: "All tripleS videos" });
        expect(within(table).getByText("New video")).toBeInTheDocument();
        expect(within(table).getByText("Old video")).toBeInTheDocument();
        expect(within(table).queryByText("Not watched")).not.toBeInTheDocument();
    });

    it("shows music in its tab without an extra navigation button", async () => {
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: "Music" }));
        expect(screen.getByText("No listened releases of tripleS yet")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "View All Music" })).not.toBeInTheDocument();
    });

    it("keeps the selected tab in the URL", async () => {
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: "Music" }));
        expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=music");

        // Videos is the default, so it needs no parameter.
        await user.click(screen.getByRole("tab", { name: "Videos" }));
        expect(screen.getByTestId("current-search")).toBeEmptyDOMElement();
    });

    it.each([
        ["/artists/triples?tab=members", "Members"],
        ["/artists/triples?tab=music", "Music"],
        ["/artists/triples?tab=unknown", "Videos"],
    ])("opens the tab from %s", (path, tabName) => {
        renderRoute(path);

        expect(screen.getByRole("tab", { name: tabName })).toHaveAttribute("aria-selected", "true");
    });

    it("hides the related tab and opens videos instead when there are no related artists", () => {
        renderRoute("/artists/triples?tab=related");

        expect(screen.queryByRole("tab", { name: "Related" })).not.toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Videos" })).toHaveAttribute("aria-selected", "true");
    });

    it("hides the only former switch when there are no former members", () => {
        renderRoute("/artists/triples?tab=members");

        expect(screen.queryByRole("switch", { name: "Only former" })).not.toBeInTheDocument();
    });

    it("opens the related tab when an artist shares a member", () => {
        const otherGroup = { artistId: 2, artistName: "ARTMS", artistStatus: "active" as const, memberName: "HeeJin", memberStatus: "active" as const };
        const heeJin = { id: 22, name: "HeeJin", status: "active" as const, aliases: [], otherGroups: [otherGroup], artistName: "tripleS" };
        mocks.useArtists.mockReturnValue({
            data: [
                { id: 1, name: "tripleS", genre: "K-Pop", status: "active", members: [heeJin], youtubeChannels: [] },
                { id: 2, name: "ARTMS", genre: "K-Pop", status: "active", members: [], youtubeChannels: [] },
            ],
            isPending: false,
            isError: false,
        });
        renderRoute("/artists/triples?tab=related");

        expect(screen.getByRole("tab", { name: "Related" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("link", { name: /ARTMS/ })).toBeInTheDocument();
    });

    it("shows active members with their counts and only former ones when the switch is on", async () => {
        const chaeWon = { id: 22, name: "ChaeWon", status: "active" as const, aliases: [], otherGroups: [], artistName: "tripleS" };
        const former = { ...chaeWon, id: 23, name: "Former One", status: "former" as const };
        mocks.useArtists.mockReturnValue({
            data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [chaeWon, former], youtubeChannels: [] }],
            isPending: false,
            isError: false,
        });
        mocks.useLinks.mockReturnValue({
            data: [{
                id: 21,
                members: [chaeWon],
                highlights: [{ id: 10, linkId: 21, members: [chaeWon] }, { id: 11, linkId: 21, members: [chaeWon] }],
            }],
            isPending: false,
            isError: false,
        });
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        // The switch only belongs to the Members tab.
        expect(screen.queryByRole("switch", { name: "Only former" })).not.toBeInTheDocument();
        await user.click(screen.getByRole("tab", { name: "Members" }));

        const chaeWonLink = screen.getByRole("link", { name: "Open ChaeWon" });
        expect(chaeWonLink).toHaveAttribute("href", "/artists/triples/members/chaewon");
        expect(within(chaeWonLink).getByText("1 total video · 2 total highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open Former One" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("switch", { name: "Only former" }));
        const formerLink = screen.getByRole("link", { name: "Open Former One" });
        expect(within(formerLink).getByText("0 total videos · 0 total highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ChaeWon" })).not.toBeInTheDocument();
    });

    it("shows member highlights in the video highlight layout and plays their saved timestamp", async () => {
        const member = { id: 22, name: "YeonJi", status: "active" as const, aliases: [], otherGroups: [], artistName: "tripleS" };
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
            playableInEmbed: null,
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
        const { unmount } = renderRoute("/artists/triples/members/yeonji");

        // Video 21 is the only video, with one of its two highlights featuring YeonJi.
        expect(screen.getByText("Total videos: 1 · Total highlights: 1")).toBeInTheDocument();
        const year = screen.getByRole("button", { name: "2026 highlights (1)" });
        await user.click(year);
        const highlight = screen.getByRole("listitem");
        expect(within(highlight).getByText("Funny Face")).toBeInTheDocument();
        // The open member is grayed out, the other member links to their own page.
        expect(within(highlight).getByText("YeonJi")).toHaveAttribute("aria-current", "page");
        expect(within(highlight).getByRole("link", { name: "Other" })).toHaveAttribute(
            "href",
            "/artists/triples/members/other",
        );
        expect(within(highlight).getByText("funny")).toBeInTheDocument();
        expect(within(highlight).getByText("08:52")).toBeInTheDocument();
        expect(within(highlight).queryByText("Video")).not.toBeInTheDocument();
        expect(within(highlight).getAllByRole("link")).toHaveLength(1);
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
        // Not on a member page, so both members are links.
        expect(within(videoHighlights).getByRole("link", { name: "YeonJi" })).toBeInTheDocument();
        // "Other" is in both highlights of the video.
        expect(within(videoHighlights).getAllByRole("link", { name: "Other" })).toHaveLength(2);
        expect(within(videoHighlights).getByText("funny")).toBeInTheDocument();
        expect(within(videoHighlights).getByText("08:52")).toBeInTheDocument();
        expect(within(videoHighlights).getByRole("button", { name: "Edit highlight Funny Face" })).toBeInTheDocument();
    });

    it("opens the member and keyword pages from the badges in the video table", async () => {
        const member = { id: 22, name: "ChaeWon", status: "active" as const, aliases: [], otherGroups: [], artistName: "tripleS" };
        const video: LinkDto = {
            id: 21,
            url: "https://youtube.com/watch?v=example",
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
            playableInEmbed: null,
            positionSeconds: null,
            durationSeconds: null,
            rating: 8,
            status: "watched",
            artistId: 1,
            artistName: "tripleS",
            artistGenre: "K-Pop",
            isCollaboration: false,
            keywords: ["funny", "cute"],
            members: [member],
            highlights: [{
                id: 10,
                linkId: 21,
                description: "Funny Face",
                positionSeconds: 532,
                keywords: ["funny", "sad"],
                members: [member],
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
        const { unmount } = renderRoute("/artists/triples");

        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        // "sad" is only on the highlight, but still shown as a keyword of the video.
        expect(screen.getByRole("link", { name: "sad" })).toHaveAttribute("href", "/artists/triples/keywords/sad");
        await user.click(screen.getByRole("link", { name: "ChaeWon" }));
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/chaewon");
        expect(screen.getByRole("heading", { name: "ChaeWon" })).toBeInTheDocument();

        unmount();
        renderRoute("/artists/triples");
        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        await user.click(screen.getByRole("link", { name: "funny" }));
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/keywords/funny");

        // The keyword page has its own header instead of the artist's.
        expect(screen.getByRole("heading", { level: 1, name: "funny" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByText("Total videos: 1 · Total highlights: 1")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        // Same table and actions as on the artist page.
        const table = screen.getByRole("table", { name: "tripleS videos from 2026" });
        expect(within(table).getByText("Video description")).toBeInTheDocument();
        expect(within(table).getByRole("button", { name: "More actions for Video" })).toBeInTheDocument();
        expect(screen.getByLabelText("Filter by members and keywords")).toBeInTheDocument();
        await user.click(within(table).getByRole("button", { name: "Show details for Video" }));
        expect(screen.getByRole("button", { name: "Edit highlight Funny Face" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "2026 highlights (1)" }));
        // Once in the expanded video row, once in "Highlights by Year".
        expect(screen.getAllByText("Funny Face")).toHaveLength(2);
    });

    it("shows an empty state for a keyword without videos", () => {
        renderRoute("/artists/triples/keywords/bickering");

        expect(screen.getByRole("heading", { level: 1, name: "bickering" })).toBeInTheDocument();
        expect(screen.getByText("No videos with this keyword")).toBeInTheDocument();
    });

    it("links members by name and opens them from that URL", async () => {
        const member = { id: 22, name: "Chae Won", status: "active" as const, aliases: [], otherGroups: [], artistName: "tripleS" };
        mocks.useArtists.mockReturnValue({
            data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [member], youtubeChannels: [] }],
            isPending: false,
            isError: false,
        });
        const user = userEvent.setup();
        renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: "Members" }));
        const link = screen.getByRole("link", { name: /Chae Won/ });
        expect(link).toHaveAttribute("href", "/artists/triples/members/chae-won");

        await user.click(link);
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/chae-won");
        expect(screen.queryByText("Member not found")).not.toBeInTheDocument();
    });

    it("shows the member instead of the artist in the page header", () => {
        const member = { id: 22, name: "YeonJi", status: "active" as const, aliases: ["연지", "Kong Yeonji"], otherGroups: [], artistName: "tripleS" };
        mocks.useArtists.mockReturnValue({
            data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [member], youtubeChannels: [] }],
            isPending: false,
            isError: false,
        });
        renderRoute("/artists/triples/members/yeonji");

        expect(screen.getByRole("heading", { level: 1, name: "YeonJi" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "tripleS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Edit member" })).toBeInTheDocument();
        // Leads back to the Members tab the member was opened from.
        expect(screen.getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples?tab=members");
        expect(screen.getByText("Active")).toBeInTheDocument();
        const aliases = screen.getByRole("list", { name: "Aliases" });
        expect(within(aliases).getByText("연지")).toBeInTheDocument();
        expect(within(aliases).getByText("Kong Yeonji")).toBeInTheDocument();
    });

    it("edits the member with a prefilled form and follows the new name in the URL", async () => {
        const member = { id: 22, name: "YeonJi", status: "active" as const, aliases: ["연지"], otherGroups: [], artistName: "tripleS" };
        mocks.useArtists.mockReturnValue({
            data: [{ id: 1, name: "tripleS", genre: "K-Pop", members: [member], youtubeChannels: [] }],
            isPending: false,
            isError: false,
        });
        mocks.updateMember.mockImplementation((_input, options) => options.onSuccess());
        const user = userEvent.setup();
        renderRoute("/artists/triples/members/yeonji");

        await user.click(screen.getByRole("button", { name: "Edit member" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Display name");
        expect(nameInput).toHaveValue("YeonJi");
        expect(within(dialog).getByLabelText("Search aliases (comma-separated)")).toHaveValue("연지");

        await user.clear(nameInput);
        await user.type(nameInput, "Kong YeonJi");
        await user.click(within(dialog).getByRole("button", { name: "Save" }));

        expect(mocks.updateMember).toHaveBeenCalledWith(
            { id: 22, name: "Kong YeonJi", status: "active", aliases: ["연지"] },
            expect.anything(),
        );
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/kong-yeonji");
    });

    it("shows not found for an unknown member slug", () => {
        renderRoute("/artists/triples/members/nobody");
        expect(screen.getByText("Member not found")).toBeInTheDocument();
    });

    it("keeps the existing music route available", () => {
        renderRoute("/artists/triples/music");
        expect(screen.getByText("No listened releases of tripleS yet")).toBeInTheDocument();
    });

    it("shows loading instead of claiming the artist is missing", () => {
        mocks.useArtists.mockReturnValue({ isPending: true, isError: false });
        renderRoute("/artists/triples");
        expect(screen.getByRole("status")).toHaveTextContent("Loading artists");
    });
});
