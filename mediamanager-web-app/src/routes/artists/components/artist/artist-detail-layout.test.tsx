import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { MemberDetailPage } from "../members/member-detail-page";
import { KeywordDetailPage } from "../keywords/keyword-detail-page";
import { VideoDetailPage } from "../videos/video-detail-page";
import type { ArtistWithMembersDto, MemberWithGroupsDto } from "@/api/artists";
import { queryKeys } from "@/hooks/query-keys";
import { testVideo } from "@/testing/video-fixtures";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto, VideoDto, VideoHighlightDto } from "@/types/types";

type VideoMemberDto = VideoDto["members"][number];

const tripleS = makeArtist({ id: 1, name: "tripleS", gender: "female", status: "active" });

function member(overrides: Partial<MemberWithGroupsDto> & Pick<MemberWithGroupsDto, "id" | "name">) {
    return makeMember({ artistId: 1, ...overrides });
}

/** The same member as it appears on a video. */
function onVideo({ id, name, status, aliases }: MemberWithGroupsDto): VideoMemberDto {
    return { id, name, status, aliases, artistName: "tripleS" };
}

function video(overrides: Partial<VideoDto>): VideoDto {
    return {
        ...testVideo,
        id: 21,
        url: "https://youtube.com/watch?v=example",
        thumbnailUrl: null,
        title: "Video",
        description: "Video description",
        channelName: "tripleS",
        publishedAt: "2026-01-01T00:00:00.000Z",
        status: "watched",
        isCollaboration: false,
        keywords: [],
        members: [],
        ...overrides,
    };
}

function highlight(overrides: Partial<VideoHighlightDto> & Pick<VideoHighlightDto, "id" | "description">): VideoHighlightDto {
    return {
        videoId: 21,
        positionSeconds: 0,
        keywords: [],
        members: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

function startBackend(
    worker: SetupWorker,
    { artists = [tripleS], videos = [], albums = [] }: { artists?: ArtistWithMembersDto[]; videos?: VideoDto[]; albums?: AlbumDto[] } = {},
) {
    const artistBackend = createArtistBackend(artists);
    worker.use(...artistBackend.handlers, ...createVideoBackend(videos).handlers, ...createAlbumBackend(albums).handlers);
    return artistBackend;
}

/** The value next to a label in the facts card of a detail page, e.g. "Videos". */
function detailValue(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

function CurrentPath() {
    const location = useLocation();
    return (
        <>
            <p data-testid="current-path">{location.pathname}</p>
            <p data-testid="current-search">{location.search}</p>
        </>
    );
}

function renderRouteWithoutWaiting(path: string) {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<ArtistDetailPage />} />
                    {/* The same redirects for old URLs as in App.tsx. */}
                    <Route path="videos" element={<Navigate to=".." replace />} />
                    <Route path="music" element={<Navigate to={{ pathname: "..", search: "?tab=music" }} replace />} />
                    <Route path="members/:memberSlug" element={<MemberDetailPage />} />
                    <Route path="keywords/:keyword" element={<KeywordDetailPage />} />
                    <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

/**
 * Renders the route and waits until everything the page asked for is loaded.
 * Most pages show no loading state for the videos, so without this a check
 * like "is not shown" would pass before the data even arrived.
 */
async function renderRoute(path: string) {
    const result = renderRouteWithoutWaiting(path);
    // Longer than the default second: under load (many test files at once) the
    // first requests of a page can take a moment.
    await waitFor(() => {
        expect(result.queryClient.getQueryData(queryKeys.artists)).toBeDefined();
        expect(result.queryClient.isFetching()).toBe(0);
        // The page (and its videos query) only renders once the artist is loaded. Its query is
        // then already in the cache, but starts fetching a moment later, in an effect. In that
        // gap isFetching() is 0 too, so also wait until no query is still waiting for its data.
        // Disabled queries (e.g. the discography while its dialog is closed) never load.
        const waitingQueries = result.queryClient.getQueryCache().getAll()
            .filter((query) => query.state.status === "pending" && !query.isDisabled());
        expect(waitingQueries).toHaveLength(0);
    }, { timeout: 3000 });
    return result;
}

describe("ArtistDetailLayout", () => {
    test.for(["/artists/triples", "/artists/tripleS"])("renders the artist at %s", async (path, { worker }) => {
        startBackend(worker);
        await renderRoute(path);

        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    test("shows the artist in the breadcrumb instead of a large title", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");

        // The breadcrumb shows the name, so the heading is for screen readers only.
        expect(screen.getByRole("heading", { level: 1, name: "tripleS" })).toHaveClass("sr-only");
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Artists" })).toHaveAttribute("href", "/artists");
        expect(within(breadcrumb).getByText("tripleS")).toHaveAttribute("aria-current", "page");
    });

    test("shows an edit button instead of back or delete buttons", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");

        expect(screen.getByRole("button", { name: "Edit artist" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /back/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    });

    test("edits the artist with a prefilled form and follows the new name in the URL", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = await renderRoute("/artists/triples?tab=music&view=songs");

        await user.click(screen.getByRole("button", { name: "Edit artist" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Artist name *");
        expect(nameInput).toHaveValue("tripleS");
        expect(within(dialog).getByLabelText("Type")).toHaveTextContent("Group");

        await user.clear(nameInput);
        await user.type(nameInput, "tripleS Renamed");
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        await waitFor(() => {
            expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples-renamed");
        });
        // The open tab and its filters stay.
        expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=music&view=songs");
        expect(backend.artists[0]).toMatchObject({
            id: 1,
            name: "tripleS Renamed",
            type: "group",
            gender: "female",
            status: "active",
        });
        // The renamed artist is found under its new URL.
        expect(await screen.findByRole("heading", { name: "tripleS Renamed" })).toBeInTheDocument();
    });

    test("redirects the old videos URL to the videos tab", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/videos");

        // The redirect sits inside the layout, so it runs once the artist is loaded.
        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples"));
        expect(screen.getByRole("tab", { name: /^Videos/ })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByText("No watched videos found for tripleS")).toBeInTheDocument();
    });

    test("lists the videos of a year as rows that open the video page", async ({ worker }) => {
        startBackend(worker, { videos: [video({ rating: 9 })] });
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        const list = screen.getByRole("list", { name: "tripleS videos from 2026" });
        const row = within(list).getByRole("link", { name: /Video description/ });
        expect(row).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        // The rating as a badge after its label.
        expect(row).toHaveTextContent("Rating: 9");
        // The row is only a link; everything else is on the video page.
        expect(within(list).queryByRole("button")).not.toBeInTheDocument();

        await user.click(row);
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/videos/2026/21");
        expect(await screen.findByRole("heading", { level: 1, name: "Video description" })).toBeInTheDocument();
    });

    test("shows all videos of every year in one box, best rating first", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, title: "New", description: "New video", rating: 8, publishedAt: "2026-03-01T00:00:00.000Z" }),
                video({ id: 32, title: "Old", description: "Old video", rating: 10, publishedAt: "2024-03-01T00:00:00.000Z" }),
                video({ id: 33, title: "Planned", description: "Not watched", status: "to-watch", publishedAt: "2025-03-01T00:00:00.000Z" }),
            ],
        });
        const { user } = await renderRoute("/artists/triples");

        // "All videos" comes first, then the years from newest to oldest.
        const boxNames = screen.getAllByRole("button", { name: /videos \(\d+\)$/ })
            .map((button) => button.getAttribute("aria-label"));
        expect(boxNames).toEqual(["All videos (2)", "2026 videos (1)", "2024 videos (1)"]);

        await user.click(screen.getByRole("button", { name: "All videos (2)" }));
        const list = screen.getByRole("list", { name: "All tripleS videos" });
        const rowNames = within(list).getAllByRole("link").map((row) => row.querySelector(".font-semibold")?.textContent);
        expect(rowNames).toEqual(["Old video", "New video"]);
        expect(within(list).queryByText("Not watched")).not.toBeInTheDocument();
    });

    test("filters the videos by rating and keeps the filter in the URL", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, description: "Perfect", rating: 10 }),
                video({ id: 32, description: "Good", rating: 8 }),
            ],
        });
        const { user, unmount } = await renderRoute("/artists/triples");

        // "Filters" sits in the row of the tabs, like on the other tabs.
        const filters = screen.getByRole("button", { name: "Filters" });
        expect(screen.getByRole("tablist").parentElement).toContainElement(filters);
        // All videos at first.
        expect(screen.getByRole("button", { name: "All videos (2)" })).toBeInTheDocument();

        await user.click(filters);
        await user.click(await screen.findByRole("menuitemradio", { name: "9+" }));
        await user.keyboard("{Escape}");
        expect(screen.getByTestId("current-search")).toHaveTextContent("?videoRating=9");
        await user.click(screen.getByRole("button", { name: "All videos (1)" }));
        const list = screen.getByRole("list", { name: "All tripleS videos" });
        expect(within(list).getByText("Perfect")).toBeInTheDocument();
        expect(within(list).queryByText("Good")).not.toBeInTheDocument();
        unmount();

        // Opening that URL again, e.g. with "Back" from a video, keeps the filter.
        const { user: secondUser } = await renderRoute("/artists/triples?videoRating=9");
        expect(screen.getByRole("button", { name: "All videos (1)" })).toBeInTheDocument();
        await secondUser.click(screen.getByRole("button", { name: "Filters" }));
        expect(await screen.findByRole("menuitemradio", { name: "9+" })).toHaveAttribute("aria-checked", "true");
    });

    test("finds videos by member or keyword with one search over all years", async ({ worker }) => {
        const chaeWon = member({ id: 22, name: "ChaeWon" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [chaeWon] }],
            videos: [
                video({ id: 31, description: "With ChaeWon", members: [onVideo(chaeWon)] }),
                video({ id: 32, description: "Funny one", keywords: ["funny"], publishedAt: "2024-03-01T00:00:00.000Z" }),
            ],
        });
        const { user } = await renderRoute("/artists/triples");

        await user.type(screen.getByRole("searchbox", { name: "Search members and keywords" }), "funny");
        expect(screen.getByRole("button", { name: "All videos (1)" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^2026 videos/ })).not.toBeInTheDocument();

        await user.clear(screen.getByRole("searchbox", { name: "Search members and keywords" }));
        await user.type(screen.getByRole("searchbox", { name: "Search members and keywords" }), "nobody");
        expect(screen.getByText("No videos match your search and filters")).toBeInTheDocument();
    });

    test("counts the watched videos, listened releases, channels and members in the tabs", async ({ worker }) => {
        const artist = makeArtist({
            ...tripleS,
            youtubeChannels: [makeChannel({ id: 1 }), makeChannel({ id: 2 })],
            members: [member({ id: 1, name: "SeoYeon" }), member({ id: 2, name: "HyeRin" }), member({ id: 3, name: "JiWoo", status: "former" })],
        });
        startBackend(worker, {
            artists: [artist],
            videos: [
                video({ id: 1, artistId: 1, status: "watched" }),
                video({ id: 2, artistId: 1, status: "watched" }),
                // Still on the videos page, not on the artist page.
                video({ id: 3, artistId: 1, status: "to-watch" }),
                video({ id: 4, artistId: 2, status: "watched" }),
            ],
            albums: [
                makeAlbum({ id: 1, artistId: 1, status: "listened" }),
                // Still on the music page, not on the artist page.
                makeAlbum({ id: 2, artistId: 1, status: "listening" }),
            ],
        });
        await renderRoute("/artists/triples");

        expect(screen.getByRole("tab", { name: "Videos 2" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Music 1" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Channels 2" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Members 3" })).toBeInTheDocument();
    });

    test("shows 0 for an artist without videos, releases, channels or members", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");

        expect(screen.getByRole("tab", { name: "Videos 0" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Music 0" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Channels 0" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Members 0" })).toBeInTheDocument();
    });

    test("shows music in its tab without an extra navigation button", async ({ worker }) => {
        startBackend(worker);
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: /^Music/ }));
        expect(await screen.findByText("No listened releases of tripleS yet")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "View All Music" })).not.toBeInTheDocument();
    });

    test("keeps the selected tab in the URL", async ({ worker }) => {
        startBackend(worker);
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: /^Music/ }));
        expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=music");
        // Wait for the albums, so the request does not outlive the test.
        await screen.findByText("No listened releases of tripleS yet");

        // Videos is the default, so it needs no parameter.
        await user.click(screen.getByRole("tab", { name: /^Videos/ }));
        expect(screen.getByTestId("current-search")).toBeEmptyDOMElement();
    });

    test.for([
        ["/artists/triples?tab=members", "Members"],
        ["/artists/triples?tab=music", "Music"],
        ["/artists/triples?tab=unknown", "Videos"],
    ])("opens the tab from %s", async ([path, tabName], { worker }) => {
        startBackend(worker);
        await renderRoute(path);

        expect(screen.getByRole("tab", { name: new RegExp(`^${tabName}`) })).toHaveAttribute("aria-selected", "true");
    });

    test("hides the related tab and opens videos instead when there are no related artists", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples?tab=related");

        expect(screen.queryByRole("tab", { name: /^Related/ })).not.toBeInTheDocument();
        expect(screen.getByRole("tab", { name: /^Videos/ })).toHaveAttribute("aria-selected", "true");
    });

    test("offers no member filters when there are no former members", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples?tab=members");

        expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument();
    });

    test("shows the filters and the import of the music tab in the row of the tabs", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples?tab=music");

        const row = screen.getByRole("tablist").parentElement;
        expect(row).toContainElement(screen.getByRole("button", { name: "Filters" }));
        expect(row).toContainElement(screen.getByRole("button", { name: "Import releases" }));
    });

    test("keeps the music filters in the URL and reads them back", async ({ worker }) => {
        startBackend(worker);
        const { user, unmount } = await renderRoute("/artists/triples?tab=music");

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "Songs" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "9+" }));
        expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=music&view=songs&rating=9");
        unmount();

        // Opening that URL again, e.g. with "Back" from an album, shows the same filters.
        const { user: secondUser } = await renderRoute("/artists/triples?tab=music&view=songs&rating=9");
        await secondUser.click(screen.getByRole("button", { name: "Filters" }));
        expect(await screen.findByRole("menuitemradio", { name: "Songs" })).toHaveAttribute("aria-checked", "true");
        expect(screen.getByRole("menuitemradio", { name: "9+" })).toHaveAttribute("aria-checked", "true");
    });

    test("adds a YouTube channel from the row of the tabs", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = await renderRoute("/artists/triples?tab=channels");

        const addButton = screen.getByRole("button", { name: "Add YouTube channel" });
        expect(screen.getByRole("tablist").parentElement).toContainElement(addButton);
        await user.click(addButton);
        const dialog = await screen.findByRole("dialog");
        await user.type(within(dialog).getByLabelText("YouTube channel URL"), "https://www.youtube.com/@triples");
        // A new channel starts as the artist's own.
        expect(within(dialog).getByLabelText("Type")).toHaveTextContent("Official");
        await user.click(within(dialog).getByRole("button", { name: "Add channel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].youtubeChannels.map((channel) => [channel.url, channel.type])).toEqual([
            ["https://www.youtube.com/@triples", "official"],
        ]);
    });

    test("opens the Channels tab from an old link to the YouTube tab", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples?tab=youtube");

        expect(screen.getByRole("tab", { name: /^Channels/ })).toHaveAttribute("aria-selected", "true");
    });

    test("opens the related tab when an artist shares a member", async ({ worker }) => {
        const heeJin = member({
            id: 22,
            name: "HeeJin",
            otherGroups: [{ artistId: 2, artistName: "ARTMS", artistStatus: "active", memberName: "HeeJin", memberStatus: "active" }],
        });
        startBackend(worker, {
            artists: [
                { ...tripleS, members: [heeJin] },
                makeArtist({ id: 2, name: "ARTMS" }),
            ],
        });
        await renderRoute("/artists/triples?tab=related");

        expect(screen.getByRole("tab", { name: /^Related/ })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("link", { name: /ARTMS/ })).toBeInTheDocument();
    });

    test("shows active members with their counts and only former ones when the filter is on", async ({ worker }) => {
        const chaeWon = member({ id: 22, name: "ChaeWon" });
        const former = member({ id: 23, name: "Former One", status: "former" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [chaeWon, former] }],
            videos: [video({
                members: [onVideo(chaeWon)],
                highlights: [
                    highlight({ id: 10, description: "First", members: [onVideo(chaeWon)] }),
                    highlight({ id: 11, description: "Second", members: [onVideo(chaeWon)] }),
                ],
            })],
        });
        const { user } = await renderRoute("/artists/triples");

        // "Only former" only belongs to the Members tab; the Videos tab filters by rating.
        await user.click(screen.getByRole("button", { name: "Filters" }));
        expect(await screen.findByRole("menuitemradio", { name: "9+" })).toBeInTheDocument();
        expect(screen.queryByRole("menuitemcheckbox", { name: "Only former" })).not.toBeInTheDocument();
        await user.keyboard("{Escape}");
        await user.click(screen.getByRole("tab", { name: /^Members/ }));

        const chaeWonVideo = screen.getByRole("link", { name: "Open ChaeWon" });
        expect(chaeWonVideo).toHaveAttribute("href", "/artists/triples/members/chaewon");
        expect(within(chaeWonVideo).getByText("1 video")).toBeInTheDocument();
        expect(within(chaeWonVideo).getByText("2 highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open Former One" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemcheckbox", { name: "Only former" }));
        await user.keyboard("{Escape}");
        expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=members&status=former");
        const formerVideo = screen.getByRole("link", { name: "Open Former One" });
        expect(within(formerVideo).getByText("0 videos")).toBeInTheDocument();
        expect(within(formerVideo).getByText("0 highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ChaeWon" })).not.toBeInTheDocument();
    });

    test("shows member highlights in the video highlight layout and plays their saved timestamp", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi" });
        const other = member({ id: 23, name: "Other" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [yeonJi] }],
            videos: [video({
                url: "https://youtube.com/watch?v=example&t=10",
                publishedAt: "2026-01-01",
                members: [onVideo(yeonJi), onVideo(other)],
                highlights: [
                    highlight({
                        id: 10,
                        description: "Funny Face",
                        positionSeconds: 532,
                        keywords: ["funny"],
                        members: [onVideo(yeonJi), onVideo(other)],
                    }),
                    highlight({ id: 11, description: "Other highlight", positionSeconds: 20, members: [onVideo(other)] }),
                ],
            })],
        });
        const { user, unmount } = await renderRoute("/artists/triples/members/yeonji");

        // Video 21 is the only video, with one of its two highlights featuring YeonJi.
        expect(detailValue("Videos")).toHaveTextContent("1");
        expect(detailValue("Highlights")).toHaveTextContent("1");
        const year = screen.getByRole("button", { name: "2026 highlights (1)" });
        await user.click(year);
        const highlightItem = within(screen.getByRole("list", { name: "Highlights from 2026" })).getByRole("listitem");
        expect(within(highlightItem).getByText("Funny Face")).toBeInTheDocument();
        // The open member is grayed out, the other member links to their own page.
        expect(within(highlightItem).getByText("YeonJi")).toHaveAttribute("aria-current", "page");
        expect(within(highlightItem).getByRole("link", { name: "Other" })).toHaveAttribute(
            "href",
            "/artists/triples/members/other",
        );
        expect(within(highlightItem).getByText("funny")).toBeInTheDocument();
        expect(within(highlightItem).getByText("08:52")).toBeInTheDocument();
        expect(within(highlightItem).queryByText("Video")).not.toBeInTheDocument();
        expect(within(highlightItem).getAllByRole("link")).toHaveLength(1);
        expect(screen.queryByText("Other highlight")).not.toBeInTheDocument();
        expect(within(highlightItem).queryByRole("button", { name: /edit|delete/i })).not.toBeInTheDocument();

        await user.click(within(highlightItem).getByRole("button", { name: "Open Funny Face at 08:52 on YouTube" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("link", { name: "Continue to YouTube" }))
            .toHaveAttribute("href", "https://youtube.com/watch?v=example&t=532");
        expect(within(dialog).queryByRole("group", { name: "Resume time" })).not.toBeInTheDocument();

        unmount();
        await renderRoute("/artists/triples/videos/2026/21");
        const videoHighlights = screen.getByRole("list", { name: "Highlights" });
        expect(within(videoHighlights).getByText("Funny Face")).toBeInTheDocument();
        // Not on a member page, so both members are links.
        expect(within(videoHighlights).getByRole("link", { name: "YeonJi" })).toBeInTheDocument();
        // "Other" is in both highlights of the video.
        expect(within(videoHighlights).getAllByRole("link", { name: "Other" })).toHaveLength(2);
        expect(within(videoHighlights).getByText("funny")).toBeInTheDocument();
        expect(within(videoHighlights).getByText("08:52")).toBeInTheDocument();
        expect(within(videoHighlights).getByRole("button", { name: "Edit highlight Funny Face" })).toBeInTheDocument();
    });

    test("opens the member and keyword pages from the badges on the video page", async ({ worker }) => {
        const chaeWon = member({ id: 22, name: "ChaeWon" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [chaeWon] }],
            videos: [video({
                publishedAt: "2026-01-01",
                keywords: ["funny", "cute"],
                members: [onVideo(chaeWon)],
                highlights: [highlight({
                    id: 10,
                    description: "Funny Face",
                    positionSeconds: 532,
                    keywords: ["funny", "sad"],
                    members: [onVideo(chaeWon)],
                })],
            })],
        });
        const { user, unmount } = await renderRoute("/artists/triples/videos/2026/21");

        // "sad" is only on the highlight, but still shown as a keyword of the video.
        expect(screen.getAllByRole("link", { name: "sad" })[0]).toHaveAttribute("href", "/artists/triples/keywords/sad");
        await user.click(screen.getAllByRole("link", { name: "ChaeWon" })[0]);
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/chaewon");
        expect(screen.getByRole("heading", { name: "ChaeWon" })).toBeInTheDocument();

        unmount();
        const { user: secondUser } = await renderRoute("/artists/triples/videos/2026/21");
        await secondUser.click(screen.getAllByRole("link", { name: "funny" })[0]);
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/keywords/funny");

        // The keyword page has its own header instead of the artist's.
        expect(screen.getByRole("heading", { level: 1, name: "funny" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(detailValue("Videos")).toHaveTextContent("1");
        expect(detailValue("Highlights")).toHaveTextContent("1");

        // Same rows as on the Videos tab, leading to the same video page.
        await secondUser.click(screen.getByRole("button", { name: "2026 videos (1)" }));
        const list = screen.getByRole("list", { name: "tripleS videos from 2026" });
        expect(within(list).getByRole("link", { name: /Video description/ })).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        await secondUser.click(screen.getByRole("button", { name: "2026 highlights (1)" }));
        expect(screen.getByText("Funny Face")).toBeInTheDocument();
    });

    test("shows an empty state for a keyword without videos", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/keywords/bickering");

        expect(screen.getByRole("heading", { level: 1, name: "bickering" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByText("bickering")).toHaveAttribute("aria-current", "page");
        expect(screen.getByText("No videos with this keyword")).toBeInTheDocument();
    });

    test("links members by name and opens them from that URL", async ({ worker }) => {
        startBackend(worker, { artists: [{ ...tripleS, members: [member({ id: 22, name: "Chae Won" })] }] });
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("tab", { name: /^Members/ }));
        const video = screen.getByRole("link", { name: /Chae Won/ });
        expect(video).toHaveAttribute("href", "/artists/triples/members/chae-won");

        await user.click(video);
        expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/chae-won");
        expect(screen.queryByText("Member not found")).not.toBeInTheDocument();
    });

    test("shows the member instead of the artist in the page header", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi", aliases: ["연지", "Kong Yeonji"] });
        startBackend(worker, { artists: [{ ...tripleS, members: [yeonJi] }] });
        await renderRoute("/artists/triples/members/yeonji");

        expect(screen.getByRole("heading", { level: 1, name: "YeonJi" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "tripleS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Edit member" })).toBeInTheDocument();
        // The breadcrumb leads back to the artist and to the Members tab the member was opened from.
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Artists" })).toHaveAttribute("href", "/artists");
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByRole("link", { name: "Members" })).toHaveAttribute("href", "/artists/triples?tab=members");
        expect(within(breadcrumb).getByText("YeonJi")).toHaveAttribute("aria-current", "page");
        expect(detailValue("Status")).toHaveTextContent("Active");
        const aliases = screen.getByRole("list", { name: "Aliases" });
        expect(within(aliases).getByText("연지")).toBeInTheDocument();
        expect(within(aliases).getByText("Kong Yeonji")).toBeInTheDocument();
    });

    test("shows the other groups of a member in the profile card and links to them", async ({ worker }) => {
        const heeJin = member({
            id: 22,
            name: "HeeJin",
            otherGroups: [{ artistId: 2, artistName: "ARTMS", artistStatus: "active", memberName: "HeeJin", memberStatus: "active" }],
        });
        startBackend(worker, { artists: [{ ...tripleS, members: [heeJin] }, makeArtist({ id: 2, name: "ARTMS" })] });
        await renderRoute("/artists/triples/members/heejin");

        const otherGroups = detailValue("Other groups");
        expect(otherGroups).not.toBeNull();
        expect(within(otherGroups as HTMLElement).getByRole("link", { name: /ARTMS/ }))
            .toHaveAttribute("href", "/artists/artms/members/heejin");
        // Without aliases the row is left out instead of staying empty.
        expect(screen.queryByText("Aliases", { selector: "dt" })).not.toBeInTheDocument();
    });

    test("edits the member with a prefilled form and follows the new name in the URL", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi", aliases: ["연지"] });
        const backend = startBackend(worker, { artists: [{ ...tripleS, members: [yeonJi] }] });
        const { user } = await renderRoute("/artists/triples/members/yeonji");

        await user.click(screen.getByRole("button", { name: "Edit member" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Display name");
        expect(nameInput).toHaveValue("YeonJi");
        expect(within(dialog).getByLabelText("Search aliases (comma-separated)")).toHaveValue("연지");

        await user.clear(nameInput);
        await user.type(nameInput, "Kong YeonJi");
        await user.click(within(dialog).getByRole("button", { name: "Save member" }));

        await waitFor(() => {
            expect(screen.getByTestId("current-path")).toHaveTextContent("/artists/triples/members/kong-yeonji");
        });
        expect(backend.artists[0].members[0]).toMatchObject({ id: 22, name: "Kong YeonJi", status: "active", aliases: ["연지"] });
        // The renamed member is found under the new URL.
        expect(await screen.findByRole("heading", { level: 1, name: "Kong YeonJi" })).toBeInTheDocument();
    });

    test("adds a picture to a member from the edit dialog and shows it on the page and the Members tab", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi" });
        const backend = startBackend(worker, { artists: [{ ...tripleS, members: [yeonJi] }] });
        const { user } = await renderRoute("/artists/triples/members/yeonji");
        expect(screen.getByRole("img", { name: "No picture for YeonJi" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Edit member" }));
        const dialog = await screen.findByRole("dialog");
        await user.type(within(dialog).getByLabelText("Picture link"), "https://kprofiles.com/yeonji.jpg");
        await user.click(within(dialog).getByRole("button", { name: "Save member" }));

        const picture = await screen.findByRole("img", { name: "Picture of YeonJi" });
        const imageFile = backend.artists[0].members[0].imageFile;
        expect(picture).toHaveAttribute("src", `/api/images/${imageFile}`);

        await user.click(within(screen.getByRole("navigation", { name: "breadcrumb" })).getByRole("link", { name: "Members" }));
        expect(await screen.findByRole("img", { name: "Picture of YeonJi" })).toHaveAttribute("src", `/api/images/${imageFile}`);
    });

    test("shows not found for an unknown member slug", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/members/nobody");

        expect(screen.getByText("Member not found")).toBeInTheDocument();
    });

    test("redirects the old music URL to the music tab", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/music");

        await waitFor(() => expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=music"));
        expect(screen.getByRole("tab", { name: /^Music/ })).toHaveAttribute("aria-selected", "true");
        expect(await screen.findByText("No listened releases of tripleS yet")).toBeInTheDocument();
    });

    test("shows loading instead of claiming the artist is missing", async ({ worker }) => {
        startBackend(worker);
        // Added last, so it answers before the backend.
        worker.use(http.get("/artists", () => delay("infinite")));
        renderRouteWithoutWaiting("/artists/triples");

        expect(await screen.findByRole("status")).toHaveTextContent("Loading artists");
    });
});
