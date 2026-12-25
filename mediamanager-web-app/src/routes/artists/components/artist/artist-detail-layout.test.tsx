import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { ArtistDetailsPage } from "./artist-details-page";
import { ArtistChannelsPage, ArtistMembersPage, ArtistRelatedPage } from "./artist-section-pages";
import { ChannelDetailPage } from "../youtube-channel/channel-detail-page";
import { ArtistMusicPage, ArtistMusicYearPage } from "../music/artist-music-page";
import { ArtistVideosPage, ArtistVideoYearPage } from "../videos/artist-videos-page";
import { ArtistHighlightsPage, ArtistHighlightYearPage } from "../highlights/artist-highlights-page";
import { MemberDetailPage } from "../members/member-detail-page";
import { MemberDetailsPage } from "../members/member-details-page";
import { MemberHighlightsPage, MemberHighlightYearPage } from "../members/member-highlights-page";
import { MemberVideosPage, MemberVideoYearPage } from "../members/member-videos-page";
import { OldKeywordPageRedirect } from "../keywords/old-keyword-page-redirect";
import { VideoDetailPage } from "../videos/video-detail-page";
import type { ArtistWithMembersDto, MemberWithGroupsDto } from "@/api/artists";
import { queryKeys } from "@/hooks/query-keys";
import { testVideo } from "@/testing/video-fixtures";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createVideoBackend } from "@/testing/msw/videos";
import { createKeywordBackend } from "@/testing/msw/keywords";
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
        endSeconds: null,
        rating: null,
        keywords: [],
        members: [],
        imageFile: null,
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
    worker.use(...artistBackend.handlers, ...createVideoBackend(videos).handlers, ...createAlbumBackend(albums).handlers, ...createKeywordBackend([]).handlers);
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
                    {/* The same pages as in App.tsx. */}
                    <Route index element={<ArtistDetailPage />} />
                    <Route path="details" element={<ArtistDetailsPage />} />
                    <Route path="videos" element={<ArtistVideosPage />} />
                    <Route path="videos/:year" element={<ArtistVideoYearPage />} />
                    <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
                    <Route path="highlights" element={<ArtistHighlightsPage />} />
                    <Route path="highlights/:year" element={<ArtistHighlightYearPage />} />
                    <Route path="music" element={<ArtistMusicPage />} />
                    <Route path="music/:year" element={<ArtistMusicYearPage />} />
                    <Route path="channels" element={<ArtistChannelsPage />} />
                    <Route path="channels/:channelId" element={<ChannelDetailPage />} />
                    <Route path="members" element={<ArtistMembersPage />} />
                    <Route path="members/:memberSlug" element={<MemberDetailPage />} />
                    <Route path="members/:memberSlug/details" element={<MemberDetailsPage />} />
                    <Route path="members/:memberSlug/videos" element={<MemberVideosPage />} />
                    <Route path="members/:memberSlug/videos/:year" element={<MemberVideoYearPage />} />
                    <Route path="members/:memberSlug/highlights" element={<MemberHighlightsPage />} />
                    <Route path="members/:memberSlug/highlights/:year" element={<MemberHighlightYearPage />} />
                    <Route path="related" element={<ArtistRelatedPage />} />
                    <Route path="keywords/:keyword" element={<OldKeywordPageRedirect />} />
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

        expect(screen.getByRole("heading", { level: 1, name: "tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("list", { name: "tripleS sections" })).toBeInTheDocument();
    });

    test("shows only section cards on the artist page, the name for screen readers", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Artists" })).toHaveAttribute("href", "/artists");
        expect(within(breadcrumb).getByText("tripleS")).toHaveAttribute("aria-current", "page");
        // The card with the name already shows it, so the heading is only for screen readers.
        expect(screen.getByRole("heading", { level: 1, name: "tripleS" })).toHaveClass("sr-only");
        expect(screen.queryByText("Debut")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
    });

    test("opens the details from the card with the artist's name", async ({ worker }) => {
        startBackend(worker);
        const { user } = await renderRoute("/artists/triples");

        const list = screen.getByRole("list", { name: "tripleS sections" });
        await user.click(within(list).getByRole("link", { name: /^tripleS\s*6 details$/ }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/details");
        expect(await screen.findByText("Debut", { selector: "dt" })).toBeInTheDocument();
    });

    test("shows the facts of the artist in one card on the details page", async ({ worker }) => {
        startBackend(worker, {
            artists: [{
                ...tripleS,
                debutDate: "2015-05-13",
                members: [member({ id: 22, name: "YeonJi" }), member({ id: 23, name: "Other", status: "former" })],
            }],
        });
        await renderRoute("/artists/triples/details");

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByText("Details")).toHaveAttribute("aria-current", "page");
        expect(await screen.findByText("No keywords yet")).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1, name: "tripleS details" })).toHaveClass("sr-only");
        expect(screen.getByRole("img", { name: "No picture for tripleS" })).toBeInTheDocument();
        expect(detailValue("Rating")).toHaveTextContent("—");
        expect(detailValue("Debut")).toHaveTextContent("13.05.2015");
        expect(detailValue("Members")).toHaveTextContent("2 · 1 former");
        expect(detailValue("Contract end")).toHaveTextContent("est. 13.05.2022, likely renewed");
        expect(detailValue("Type")).toHaveTextContent("Group");
        expect(detailValue("Gender")).toHaveTextContent("Female");
        expect(detailValue("Status")).toHaveTextContent("Active");
    });

    test("counts the artist's keywords once per watched video and lists the rewatched videos", async ({ worker }) => {
        const rewatch = (id: number) => ({ id, watchedAt: "2026-12-24T12:00:00.000Z" });
        startBackend(worker, {
            videos: [
                video({ id: 1, description: "Once again", rating: 10, keywords: ["funny"], rewatches: [rewatch(1)] }),
                video({
                    id: 2,
                    description: "Twice again",
                    rating: 7,
                    keywords: ["funny"],
                    rewatches: [rewatch(2), rewatch(3)],
                    highlights: [
                        highlight({ id: 10, description: null, keywords: ["funny", "bickering"] }),
                        highlight({ id: 11, description: null, keywords: ["funny"] }),
                    ],
                }),
                // The videos page does not list it, so it does not count either.
                video({ id: 3, status: "watching", rating: 6, keywords: ["funny"] }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/details");

        // The average of 10 and 7.
        expect(within(detailValue("Rating") as HTMLElement).getByLabelText("Video rating 8.5")).toBeInTheDocument();
        const rewatched = await screen.findByRole("list", { name: "Rewatched tripleS videos" });
        expect(screen.getByRole("heading", { name: "Rewatched 3x" })).toBeInTheDocument();
        const rows = within(rewatched).getAllByRole("link");
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveTextContent("Twice again");
        expect(rows[1]).toHaveTextContent("Once again");

        expect(screen.getByRole("link", { name: "bickering 1" })).toBeInTheDocument();
        await user.click(screen.getByRole("link", { name: "funny 2" }));
        expect(await screen.findByRole("button", { name: "All videos (2)" })).toBeInTheDocument();
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos");
    });

    test("shows the average rating beside a keyword with at least 3 rated videos", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 1, rating: 10, keywords: ["funny", "cute"] }),
                video({ id: 2, rating: 8, keywords: ["funny", "cute"] }),
                video({ id: 3, rating: 6, keywords: ["funny"] }),
                video({ id: 4, rating: 6 }),
            ],
        });
        await renderRoute("/artists/triples/details");

        const funny = await screen.findByRole("link", { name: /^funny 3/ });
        expect(within(funny).getByLabelText("Video rating 8")).toBeInTheDocument();
        const cute = screen.getByRole("link", { name: "cute 2" });
        expect(within(cute).queryByLabelText(/rating/)).not.toBeInTheDocument();
    });

    test("averages the ratings of the artist's listened songs, each counting the same", async ({ worker }) => {
        startBackend(worker, {
            albums: [
                makeAlbum({ id: 1, artistId: 1, status: "listened", tracks: [makeTrack({ id: 1, rating: 10 })] }),
                makeAlbum({
                    id: 2,
                    artistId: 1,
                    status: "listened",
                    tracks: [makeTrack({ id: 2, rating: 7 }), makeTrack({ id: 3, rating: 7 }), makeTrack({ id: 4, skipped: true })],
                }),
                makeAlbum({ id: 3, artistId: 1, status: "listening", tracks: [makeTrack({ id: 5, rating: 1 })] }),
            ],
        });
        await renderRoute("/artists/triples/details");

        // 24 / 3 songs; the average of the two albums would be 8.5.
        expect(within(detailValue("Rating") as HTMLElement).getByLabelText("Music rating 8")).toBeInTheDocument();
        // No video is rated.
        expect(screen.queryByLabelText(/^Video rating/)).not.toBeInTheDocument();
    });

    test("counts only the keywords of a member's own highlights", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi" });
        const other = member({ id: 23, name: "Other" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [yeonJi, other] }],
            videos: [video({
                keywords: ["funny"],
                members: [onVideo(yeonJi), onVideo(other)],
                highlights: [
                    highlight({ id: 10, description: null, keywords: ["bickering"], members: [onVideo(yeonJi)] }),
                    highlight({ id: 11, description: null, keywords: ["crying"], members: [onVideo(other)] }),
                ],
            })],
        });
        await renderRoute("/artists/triples/members/yeonji/details");

        expect(await screen.findByRole("link", { name: "funny 1" })).toHaveAttribute("href", "/artists/triples/members/yeonji/videos?q=funny");
        expect(screen.getByRole("link", { name: "bickering 1" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /crying/ })).not.toBeInTheDocument();
        // Nothing was watched again.
        expect(screen.queryByRole("heading", { name: /Rewatched/ })).not.toBeInTheDocument();
    });

    test("shows an edit button instead of back or delete buttons", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/details");

        expect(screen.getByRole("button", { name: "Edit artist" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /back/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    });

    test("edits the artist with a prefilled form and follows the new name in the URL", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = await renderRoute("/artists/triples/details");

        await user.click(screen.getByRole("button", { name: "Edit artist" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Artist name *");
        expect(nameInput).toHaveValue("tripleS");
        expect(within(dialog).getByLabelText("Type")).toHaveTextContent("Group");

        await user.clear(nameInput);
        await user.type(nameInput, "tripleS Renamed");
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        await waitFor(() => {
            expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples-renamed/details");
        });
        expect(backend.artists[0]).toMatchObject({
            id: 1,
            name: "tripleS Renamed",
            type: "group",
            gender: "female",
            status: "active",
        });
        // The renamed artist is found under its new URL.
        expect(await screen.findByRole("heading", { name: "tripleS Renamed details" })).toBeInTheDocument();
    });

    test("opens the videos from their card", async ({ worker }) => {
        startBackend(worker);
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("link", { name: /^Videos/ }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos");
        expect(await screen.findByText("No watched videos found for tripleS")).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByText("Videos")).toHaveAttribute("aria-current", "page");
    });

    test("shows the average ratings on the Videos and the Music card", async ({ worker }) => {
        startBackend(worker, {
            videos: [video({ id: 1, rating: 9 }), video({ id: 2, rating: 6 })],
            albums: [makeAlbum({ id: 1, artistId: 1, status: "listened", tracks: [makeTrack({ id: 1, rating: 7 }), makeTrack({ id: 2, rating: 6 })] })],
        });
        await renderRoute("/artists/triples");

        const videosCard = await screen.findByRole("link", { name: /^Videos.*2 videos$/ });
        expect(within(videosCard).getByLabelText("Video rating 7.5")).toBeInTheDocument();
        const musicCard = await screen.findByRole("link", { name: /^Music.*1 release$/ });
        expect(within(musicCard).getByLabelText("Music rating 6.5")).toBeInTheDocument();
    });

    test("shows the average rating of all videos and of each year", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 1, rating: 9, publishedAt: "2026-01-01" }),
                video({ id: 2, rating: 6, publishedAt: "2025-01-01" }),
                video({ id: 3, rating: null, publishedAt: "2024-01-01" }),
            ],
        });
        await renderRoute("/artists/triples/videos");

        expect(within(await screen.findByRole("button", { name: "All videos (3)" })).getByLabelText("Video rating 7.5")).toBeInTheDocument();
        expect(within(screen.getByRole("link", { name: "2026 videos (1)" })).getByLabelText("Video rating 9")).toBeInTheDocument();
        // Nothing rated, so no badge.
        expect(within(screen.getByRole("link", { name: "2024 videos (1)" })).queryByLabelText(/rating/)).not.toBeInTheDocument();
    });

    test("lists the videos of a year as rows that open the video page", async ({ worker }) => {
        startBackend(worker, { videos: [video({ rating: 9, durationSeconds: 1593 })] });
        const { user } = await renderRoute("/artists/triples/videos");

        await user.click(await screen.findByRole("link", { name: "2026 videos (1)" }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2026");
        const yearBreadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(yearBreadcrumb).getByRole("link", { name: "Videos" })).toHaveAttribute("href", "/artists/triples/videos");
        expect(within(yearBreadcrumb).getByText("2026")).toHaveAttribute("aria-current", "page");
        const list = screen.getByRole("list", { name: "tripleS videos from 2026" });
        const row = within(list).getByRole("link", { name: /Video description/ });
        expect(row).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        // The rating as a plain badge, first in the info line.
        expect(within(row).getByLabelText("Video rating 9")).toBeInTheDocument();
        expect(row).not.toHaveTextContent("Rating:");
        expect(row).toHaveTextContent("Video description9·26:33");
        // The row is only a link; everything else is on the video page.
        expect(within(list).queryByRole("button")).not.toBeInTheDocument();

        await user.click(row);
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2026/21");
        expect(await screen.findByRole("heading", { level: 1, name: "Video description" })).toBeInTheDocument();

        // The year in the breadcrumb leads back to the other videos of that year.
        const videoBreadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        await user.click(within(videoBreadcrumb).getByRole("link", { name: "2026" }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/2026");
        expect(screen.getByRole("list", { name: "tripleS videos from 2026" })).toBeInTheDocument();
    });

    test("lists videos without a publication date under \"Unknown year\"", async ({ worker }) => {
        startBackend(worker, { videos: [video({ publishedAt: null })] });
        const { user } = await renderRoute("/artists/triples/videos");

        await user.click(screen.getByRole("link", { name: "Unknown year videos (1)" }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos/unknown");
        expect(within(screen.getByRole("list", { name: "tripleS videos from Unknown year" }))
            .getByRole("link", { name: /Video description/ })).toHaveAttribute("href", "/artists/triples/videos/unknown/21");
    });

    test("shows all videos of every year in one box, best rating first", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, title: "New", description: "New video", rating: 8, publishedAt: "2026-03-01T00:00:00.000Z" }),
                video({ id: 32, title: "Old", description: "Old video", rating: 10, publishedAt: "2024-03-01T00:00:00.000Z" }),
                video({ id: 33, title: "Planned", description: "Not watched", status: "to-watch", publishedAt: "2025-03-01T00:00:00.000Z" }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/videos");

        // "All videos" comes first as a box, then a link per year from newest to oldest.
        expect(screen.getByRole("button", { name: "All videos (2)" })).toBeInTheDocument();
        const yearNames = screen.getAllByRole("link", { name: /videos \(\d+\)$/ })
            .map((link) => link.getAttribute("aria-label"));
        expect(yearNames).toEqual(["2026 videos (1)", "2024 videos (1)"]);

        await user.click(screen.getByRole("button", { name: "All videos (2)" }));
        const list = screen.getByRole("list", { name: "All tripleS videos" });
        const rowNames = within(list).getAllByRole("link").map((row) => row.querySelector(".font-semibold")?.textContent);
        expect(rowNames).toEqual(["Old video", "New video"]);
        expect(within(list).queryByText("Not watched")).not.toBeInTheDocument();
    });

    test("shows the video and highlight counts in the boxes, like the Videos card", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({
                    id: 31,
                    publishedAt: "2026-03-01T00:00:00.000Z",
                    highlights: [highlight({ id: 1, videoId: 31, description: "One" }), highlight({ id: 2, videoId: 31, description: "Two" })],
                }),
                video({ id: 32, publishedAt: "2024-03-01T00:00:00.000Z", highlights: [] }),
            ],
        });
        await renderRoute("/artists/triples/videos");

        expect(screen.getByRole("button", { name: "All videos (2)" })).toHaveTextContent("2 videos · 2 highlights");
        expect(screen.getByRole("link", { name: "2026 videos (1)" })).toHaveTextContent("1 video · 2 highlights");
        expect(screen.getByRole("link", { name: "2024 videos (1)" })).toHaveTextContent("1 video · 0 highlights");
    });

    test("filters the videos by rating and keeps the filter in the URL", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, description: "Perfect", rating: 10 }),
                video({ id: 32, description: "Good", rating: 8 }),
            ],
        });
        const { user, unmount } = await renderRoute("/artists/triples/videos");

        const filters = screen.getByRole("button", { name: "Filters" });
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
        // A year opens with the same filter.
        expect(screen.getByRole("link", { name: "2026 videos (1)" })).toHaveAttribute("href", "/artists/triples/videos/2026?videoRating=9");
        unmount();

        // Opening that URL again, e.g. with "Back" from a video, keeps the filter.
        const { user: secondUser } = await renderRoute("/artists/triples/videos?videoRating=9");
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
        const { user } = await renderRoute("/artists/triples/videos");

        // Closed until there is a search.
        expect(screen.getByRole("button", { name: "All videos (2)" })).toHaveAttribute("aria-expanded", "false");

        await user.type(screen.getByRole("searchbox", { name: "Search videos" }), "funny");
        // Kept in the URL, so "Back" from a video and the year links keep it.
        expect(screen.getByTestId("current-search").textContent).toBe("?q=funny");
        // The search opens "All videos", so its results show right away.
        expect(screen.getByRole("button", { name: "All videos (1)" })).toHaveAttribute("aria-expanded", "true");
        const list = screen.getByRole("list", { name: "All tripleS videos" });
        expect(within(list).getByText("Funny one")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /^2026 videos/ })).not.toBeInTheDocument();

        // Clearing the search goes back to the overview by year.
        await user.clear(screen.getByRole("searchbox", { name: "Search videos" }));
        expect(screen.getByRole("button", { name: "All videos (2)" })).toHaveAttribute("aria-expanded", "false");

        await user.clear(screen.getByRole("searchbox", { name: "Search videos" }));
        await user.type(screen.getByRole("searchbox", { name: "Search videos" }), "nobody");
        expect(screen.getByText("No videos match your search and filters")).toBeInTheDocument();
    });

    test("opens the highlights from their card", async ({ worker }) => {
        startBackend(worker);
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("link", { name: /^Highlights/ }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/highlights"));
        expect(await screen.findByRole("heading", { level: 1, name: "tripleS highlights" })).toBeInTheDocument();
        expect(screen.getByText("No highlights found for tripleS")).toBeInTheDocument();
    });

    test("shows the highlights of every video in one box, best rating first, then one link per year", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({
                    id: 31,
                    description: "Badge war",
                    publishedAt: "2026-03-01T00:00:00.000Z",
                    highlights: [
                        highlight({ id: 1, videoId: 31, description: "Unrated" }),
                        highlight({ id: 2, videoId: 31, description: "Good", rating: 8, positionSeconds: 565, endSeconds: 590 }),
                    ],
                }),
                video({ id: 32, publishedAt: "2024-03-01T00:00:00.000Z", highlights: [highlight({ id: 3, videoId: 32, description: "Best", rating: 10 })] }),
                // Still being watched: scenes are mostly marked then, so its highlight is listed too.
                video({ id: 33, status: "watching", publishedAt: "2026-05-01T00:00:00.000Z", highlights: [highlight({ id: 4, videoId: 33, description: "While watching", rating: 9 })] }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/highlights");

        const yearNames = screen.getAllByRole("link", { name: /highlights \(\d+\)$/ })
            .map((link) => link.getAttribute("aria-label"));
        expect(yearNames).toEqual(["2026 highlights (3)", "2024 highlights (1)"]);
        expect(screen.getByRole("link", { name: "2026 highlights (3)" })).toHaveAttribute("href", "/artists/triples/highlights/2026");

        await user.click(screen.getByRole("button", { name: "All highlights (4)" }));
        const list = screen.getByRole("list", { name: "All tripleS highlights" });
        const rowNames = within(list).getAllByRole("link").map((row) => row.querySelector(".font-semibold")?.textContent);
        expect(rowNames).toEqual(["Best", "While watching", "Good", "Unrated"]);
        // Each row names its video, the time and the rating, and opens the video page.
        const good = within(list).getByRole("link", { name: /^Good/ });
        expect(good).toHaveTextContent("Badge war");
        expect(good).toHaveTextContent("09:25–09:50");
        expect(within(good).getByLabelText("Highlight rating 8")).toBeInTheDocument();
        expect(good).toHaveAttribute("href", "/artists/triples/videos/2026/31");
    });

    test("leaves out the video's name when it is the highlight's title", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, description: "Bickering", highlights: [highlight({ id: 1, videoId: 31, description: "Bickering", rating: 9 })] }),
                video({ id: 32, description: "Badge war", highlights: [highlight({ id: 2, videoId: 32, description: "Funny face", rating: 8 })] }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/highlights");

        await user.click(screen.getByRole("button", { name: "All highlights (2)" }));
        const list = screen.getByRole("list", { name: "All tripleS highlights" });
        expect(within(list).getAllByText("Bickering")).toHaveLength(1);
        // Another name says which video the scene is from.
        expect(within(list).getByRole("link", { name: /Funny face/ })).toHaveTextContent("Badge war");
    });

    test("finds a highlight by its copied title and filters by rating in the URL", async ({ worker }) => {
        const chaeWon = member({ id: 22, name: "ChaeWon" });
        const haYeon = member({ id: 23, name: "HaYeon" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [chaeWon, haYeon] }],
            videos: [
                video({
                    id: 31,
                    members: [onVideo(chaeWon), onVideo(haYeon)],
                    highlights: [
                        highlight({ id: 1, videoId: 31, description: null, rating: 9, members: [onVideo(chaeWon), onVideo(haYeon)], keywords: ["bickering", "funny"] }),
                        highlight({ id: 2, videoId: 31, description: "Dance break", rating: 7 }),
                    ],
                }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/highlights");

        await user.type(screen.getByRole("searchbox", { name: "Search highlights" }), "ChaeWon, HaYeon · bickering, funny");
        // The search opens "All highlights", so its results show right away.
        expect(screen.getByRole("button", { name: "All highlights (1)" })).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText("ChaeWon, HaYeon · bickering, funny")).toBeInTheDocument();
        await user.clear(screen.getByRole("searchbox", { name: "Search highlights" }));

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "8+" }));
        await user.keyboard("{Escape}");
        expect(screen.getByTestId("current-search").textContent).toBe("?highlightRating=8");
        expect(screen.getByRole("button", { name: "All highlights (1)" })).toBeInTheDocument();
        // A year opens with the same filter.
        expect(screen.getByRole("link", { name: "2026 highlights (1)" })).toHaveAttribute("href", "/artists/triples/highlights/2026?highlightRating=8");
    });

    test("lists the highlights of one year on its page, with the breadcrumb back to all highlights", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({ id: 31, publishedAt: "2026-03-01T00:00:00.000Z", highlights: [highlight({ id: 1, videoId: 31, description: "This year" })] }),
                video({ id: 32, publishedAt: "2024-03-01T00:00:00.000Z", highlights: [highlight({ id: 2, videoId: 32, description: "Long ago" })] }),
            ],
        });
        await renderRoute("/artists/triples/highlights/2026");

        expect(screen.getByRole("heading", { level: 1, name: "tripleS highlights from 2026" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Highlights" })).toHaveAttribute("href", "/artists/triples/highlights");
        const list = screen.getByRole("list", { name: "tripleS highlights from 2026" });
        expect(within(list).getByText("This year")).toBeInTheDocument();
        expect(within(list).queryByText("Long ago")).not.toBeInTheDocument();
    });

    test("shows a highlight's own picture, and a placeholder for one without", async ({ worker }) => {
        startBackend(worker, {
            videos: [
                video({
                    id: 31,
                    title: "Mochiz",
                    thumbnailUrl: "https://i.ytimg.com/vi/abc/hqdefault.jpg",
                    publishedAt: "2026-03-01T00:00:00.000Z",
                    highlights: [
                        highlight({ id: 1, videoId: 31, description: "With frame", imageFile: "highlights/frame.webp" }),
                        highlight({ id: 2, videoId: 31, description: "Without frame" }),
                    ],
                }),
            ],
        });
        await renderRoute("/artists/triples/highlights/2026");

        const list = await screen.findByRole("list", { name: "tripleS highlights from 2026" });
        expect(within(list).getByRole("img", { name: "Thumbnail for With frame" })).toHaveAttribute("src", "/api/images/highlights/frame.webp");
        // Not the video's thumbnail: it shows another moment than where the scene starts.
        // The placeholder is decorative in a row, so the link still starts with the title.
        expect(within(list).queryByRole("img", { name: "Thumbnail for Mochiz" })).not.toBeInTheDocument();
        expect(within(list).getByRole("link", { name: /^Without frame/ })).toBeInTheDocument();
    });

    test("says when a year has no highlights", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/highlights/2020");

        expect(screen.getByText("No highlights from 2020")).toBeInTheDocument();
    });

    test("counts the watched videos, listened releases, channels and members on the cards", async ({ worker }) => {
        const artist = makeArtist({
            ...tripleS,
            youtubeChannels: [makeChannel({ id: 1 }), makeChannel({ id: 2 })],
            members: [member({ id: 1, name: "SeoYeon" }), member({ id: 2, name: "HyeRin" }), member({ id: 3, name: "JiWoo", status: "former" })],
        });
        startBackend(worker, {
            artists: [artist],
            videos: [
                video({ id: 1, artistId: 1, status: "watched", highlights: [highlight({ id: 1, videoId: 1, description: "One" })] }),
                video({ id: 2, artistId: 1, status: "watched" }),
                // Still on the videos page, not on the artist page; its highlight counts.
                video({ id: 3, artistId: 1, status: "watching", highlights: [highlight({ id: 2, videoId: 3, description: "Two" })] }),
                video({ id: 4, artistId: 2, status: "watched" }),
            ],
            albums: [
                makeAlbum({ id: 1, artistId: 1, status: "listened" }),
                // Still on the music page, not on the artist page.
                makeAlbum({ id: 2, artistId: 1, status: "listening" }),
            ],
        });
        await renderRoute("/artists/triples");

        expect(screen.getByRole("link", { name: /^Videos/ })).toHaveTextContent("2 videos");
        // Also the highlights of a video still being watched: scenes are mostly marked while watching.
        expect(screen.getByRole("link", { name: /^Highlights/ })).toHaveTextContent("2 highlights");
        // Only the releases, like one count on every card; the songs are on the music page.
        expect(screen.getByRole("link", { name: /^Music/ })).toHaveTextContent("1 release");
        expect(screen.getByRole("link", { name: /^Music/ })).not.toHaveTextContent("song");
        expect(screen.getByRole("link", { name: /^Channels/ })).toHaveTextContent("2 channels");
        expect(screen.getByRole("link", { name: /^Members/ })).toHaveTextContent("3 members · 1 former");
    });

    test("shows 0 for an artist without videos, releases, channels or members", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");

        expect(screen.getByRole("link", { name: /^Videos/ })).toHaveTextContent("0 videos");
        expect(screen.getByRole("link", { name: /^Highlights/ })).toHaveTextContent("0 highlights");
        expect(screen.getByRole("link", { name: /^Music/ })).toHaveTextContent("0 releases");
        expect(screen.getByRole("link", { name: /^Channels/ })).toHaveTextContent("0 channels");
        expect(screen.getByRole("link", { name: /^Members/ })).toHaveTextContent("0 members");
    });

    test.for([
        ["/artists/triples?tab=members", "/artists/triples/members", ""],
        ["/artists/triples?tab=music&view=songs", "/artists/triples/music", "?view=songs"],
        ["/artists/triples?tab=youtube", "/artists/triples/channels", ""],
        ["/artists/triples?tab=unknown", "/artists/triples/videos", ""],
    ])("sends the old link %s to its own page", async ([path, expectedPath, expectedSearch], { worker }) => {
        startBackend(worker);
        await renderRoute(path);

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe(expectedPath));
        // The filters of the old link stay.
        expect(screen.getByTestId("current-search").textContent).toBe(expectedSearch);
    });

    test("shows no related card when no artist shares a member", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples");
        expect(screen.queryByRole("link", { name: /^Related/ })).not.toBeInTheDocument();
    });

    test("leads the related page back to the artist when no artist shares a member", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/related");
        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples"));
    });

    test("offers no member filters when there are no former members", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/members");

        expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument();
    });

    test("offers the filters and the import of releases on the music page", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/music");

        expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Import releases" })).toBeInTheDocument();
    });

    test("keeps the music filters in the URL and reads them back", async ({ worker }) => {
        startBackend(worker);
        const { user, unmount } = await renderRoute("/artists/triples/music");

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "Songs" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "9+" }));
        expect(screen.getByTestId("current-search")).toHaveTextContent("?view=songs&rating=9");
        unmount();

        // Opening that URL again, e.g. with "Back" from an album, shows the same filters.
        const { user: secondUser } = await renderRoute("/artists/triples/music?view=songs&rating=9");
        await secondUser.click(screen.getByRole("button", { name: "Filters" }));
        expect(await screen.findByRole("menuitemradio", { name: "Songs" })).toHaveAttribute("aria-checked", "true");
        expect(screen.getByRole("menuitemradio", { name: "9+" })).toHaveAttribute("aria-checked", "true");
    });

    test("adds a YouTube channel on the channels page", async ({ worker }) => {
        const backend = startBackend(worker);
        const { user } = await renderRoute("/artists/triples/channels");

        await user.click(screen.getByRole("button", { name: "Add YouTube channel" }));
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

    test("leads to a YouTube channel the artist already has", async ({ worker }) => {
        startBackend(worker);
        // Answers like the real backend for a channel the artist already has.
        worker.use(http.post("/artists/{artistId}/youtube-channels", ({ response }) =>
            response(409).json({ error: "This YouTube channel has already been added to this artist.", channelId: 8 })));
        const { user } = await renderRoute("/artists/triples/channels");

        await user.click(screen.getByRole("button", { name: "Add YouTube channel" }));
        const dialog = await screen.findByRole("dialog");
        await user.type(within(dialog).getByLabelText("YouTube channel URL"), "https://www.youtube.com/@triplescosmos");
        await user.click(within(dialog).getByRole("button", { name: "Add channel" }));

        const note = await within(dialog).findByRole("note");
        expect(note).toHaveTextContent("This channel is already saved.");
        expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
        await user.click(within(note).getByRole("link", { name: "Go to channel" }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/channels/8");
    });

    test("opens the related artists from their card when an artist shares a member", async ({ worker }) => {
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
        const { user } = await renderRoute("/artists/triples");

        await user.click(screen.getByRole("link", { name: /^Related/ }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/related");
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
        const { user } = await renderRoute("/artists/triples/members");

        const chaeWonVideo = screen.getByRole("link", { name: "Open ChaeWon" });
        expect(chaeWonVideo).toHaveAttribute("href", "/artists/triples/members/chaewon");
        expect(within(chaeWonVideo).getByText("1 video")).toBeInTheDocument();
        expect(within(chaeWonVideo).getByText("2 highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open Former One" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemcheckbox", { name: "Only former" }));
        await user.keyboard("{Escape}");
        expect(screen.getByTestId("current-search")).toHaveTextContent("?status=former");
        const formerVideo = screen.getByRole("link", { name: "Open Former One" });
        expect(within(formerVideo).getByText("0 videos")).toBeInTheDocument();
        expect(within(formerVideo).getByText("0 highlights")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ChaeWon" })).not.toBeInTheDocument();
    });

    test("counts a member's highlights on a card that opens them, with a breadcrumb back to the member", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi" });
        const other = member({ id: 23, name: "Other" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [yeonJi, other] }],
            videos: [video({
                publishedAt: "2026-01-01",
                members: [onVideo(yeonJi), onVideo(other)],
                highlights: [
                    highlight({ id: 10, description: "Funny Face", positionSeconds: 532, rating: 8, members: [onVideo(yeonJi), onVideo(other)] }),
                    highlight({ id: 11, description: "Other highlight", positionSeconds: 20, members: [onVideo(other)] }),
                ],
            })],
        });
        const details = await renderRoute("/artists/triples/members/yeonji/details");
        // Video 21 is the only video, with one of its two highlights featuring YeonJi.
        expect(detailValue("Videos")).toHaveTextContent("1");
        expect(detailValue("Highlights")).toHaveTextContent("1");
        details.unmount();

        const { user } = await renderRoute("/artists/triples/members/yeonji");
        const card = screen.getByRole("link", { name: /^Highlights/ });
        expect(card).toHaveTextContent("1 highlight");
        await user.click(card);

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/yeonji/highlights"));
        expect(await screen.findByRole("heading", { level: 1, name: "YeonJi highlights" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "YeonJi" })).toHaveAttribute("href", "/artists/triples/members/yeonji");
        expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "2026 highlights (1)" })).toHaveAttribute("href", "/artists/triples/members/yeonji/highlights/2026");

        await user.click(screen.getByRole("button", { name: "All highlights (1)" }));
        const list = screen.getByRole("list", { name: "All YeonJi highlights" });
        const row = within(list).getByRole("link", { name: /^Funny Face/ });
        expect(within(row).getByLabelText("Highlight rating 8")).toBeInTheDocument();
        expect(row).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        expect(screen.queryByText("Other highlight")).not.toBeInTheDocument();
    });

    test("lists a member's highlights of one year, also from another artist's video", async ({ worker }) => {
        const heeJin = member({ id: 22, name: "HeeJin" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [heeJin] }],
            videos: [
                video({ id: 21, publishedAt: "2026-01-01", members: [onVideo(heeJin)], highlights: [highlight({ id: 10, description: "In tripleS", members: [onVideo(heeJin)] })] }),
                // A collaboration saved under ARTMS: its row opens the video below ARTMS.
                video({
                    id: 31,
                    artistId: 2,
                    artistName: "ARTMS",
                    publishedAt: "2026-06-01",
                    members: [onVideo(heeJin)],
                    highlights: [highlight({ id: 20, videoId: 31, description: "With ARTMS", members: [onVideo(heeJin)] })],
                }),
                video({ id: 41, publishedAt: "2024-01-01", members: [onVideo(heeJin)], highlights: [highlight({ id: 30, videoId: 41, description: "Long ago", members: [onVideo(heeJin)] })] }),
            ],
        });
        await renderRoute("/artists/triples/members/heejin/highlights/2026");

        expect(screen.getByRole("heading", { level: 1, name: "HeeJin highlights from 2026" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Highlights" })).toHaveAttribute("href", "/artists/triples/members/heejin/highlights");
        const list = screen.getByRole("list", { name: "HeeJin highlights from 2026" });
        expect(within(list).getByRole("link", { name: /^With ARTMS/ })).toHaveAttribute("href", "/artists/artms/videos/2026/31");
        expect(within(list).getByRole("link", { name: /^In tripleS/ })).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        expect(within(list).queryByText("Long ago")).not.toBeInTheDocument();
    });

    test("opens a member's videos from their card, as many as the members page counts", async ({ worker }) => {
        const chaeWon = member({ id: 22, name: "ChaeWon" });
        const other = member({ id: 23, name: "Other" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [chaeWon, other] }],
            videos: [
                video({ id: 21, description: "Tagged on the video", members: [onVideo(chaeWon)] }),
                // Not watched yet and only tagged on one of its highlights: the members page counts it, too.
                video({
                    id: 31,
                    description: "Tagged on a highlight",
                    status: "watching",
                    highlights: [
                        highlight({ id: 10, videoId: 31, description: "Hers", members: [onVideo(chaeWon)] }),
                        highlight({ id: 11, videoId: 31, description: "Not hers", members: [onVideo(other)] }),
                    ],
                }),
                video({ id: 41, description: "Without her", members: [onVideo(other)] }),
            ],
        });
        const { user } = await renderRoute("/artists/triples/members/chaewon");
        const card = screen.getByRole("link", { name: /^Videos/ });
        expect(card).toHaveTextContent("2 videos");
        await user.click(card);

        expect(await screen.findByRole("heading", { level: 1, name: "ChaeWon videos" })).toBeInTheDocument();
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/chaewon/videos");
        expect(screen.getByRole("link", { name: "2026 videos (2)" })).toHaveAttribute("href", "/artists/triples/members/chaewon/videos/2026");

        const allVideos = screen.getByRole("button", { name: "All videos (2)" });
        expect(allVideos).toHaveTextContent("2 videos · 1 highlight");
        await user.click(allVideos);
        const list = screen.getByRole("list", { name: "All ChaeWon videos" });
        expect(within(list).getByRole("link", { name: /Tagged on the video/ })).toHaveAttribute("href", "/artists/triples/videos/2026/21");
        expect(within(list).getByRole("link", { name: /Tagged on a highlight/ })).toBeInTheDocument();
        expect(screen.queryByText("Without her")).not.toBeInTheDocument();
    });

    test("lists a member's videos of one year, also from another artist", async ({ worker }) => {
        const heeJin = member({ id: 22, name: "HeeJin" });
        startBackend(worker, {
            artists: [{ ...tripleS, members: [heeJin] }],
            videos: [
                video({ id: 31, description: "With ARTMS", artistId: 2, artistName: "ARTMS", members: [onVideo(heeJin)] }),
                video({ id: 41, description: "Long ago", publishedAt: "2024-01-01", members: [onVideo(heeJin)] }),
            ],
        });
        await renderRoute("/artists/triples/members/heejin/videos/2026");

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Videos" })).toHaveAttribute("href", "/artists/triples/members/heejin/videos");
        const list = screen.getByRole("list", { name: "HeeJin videos from 2026" });
        expect(within(list).getByRole("link", { name: /With ARTMS/ })).toHaveAttribute("href", "/artists/artms/videos/2026/31");
        expect(within(list).queryByText("Long ago")).not.toBeInTheDocument();
    });

    test("says when a member has no videos yet", async ({ worker }) => {
        startBackend(worker, { artists: [{ ...tripleS, members: [member({ id: 22, name: "YeonJi" })] }] });
        await renderRoute("/artists/triples/members/yeonji/videos");

        expect(screen.getByText("No videos featuring YeonJi yet")).toBeInTheDocument();
    });

    test("says when a member has no highlights yet", async ({ worker }) => {
        startBackend(worker, { artists: [{ ...tripleS, members: [member({ id: 22, name: "YeonJi" })] }] });
        await renderRoute("/artists/triples/members/yeonji/highlights");

        expect(screen.getByText("No highlights featuring YeonJi yet")).toBeInTheDocument();
    });

    test("opens the member page and the searches for a keyword from the badges on the video page", async ({ worker }) => {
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
        expect(screen.getAllByRole("link", { name: "sad" })[0]).toHaveAttribute("href", "/artists/triples/videos?q=sad");
        await user.click(screen.getAllByRole("link", { name: "ChaeWon" })[0]);
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/chaewon");
        expect(screen.getByRole("heading", { name: "ChaeWon" })).toBeInTheDocument();
        unmount();

        // A keyword of the video searches the videos, with the results open.
        const second = await renderRoute("/artists/triples/videos/2026/21");
        const [videoKeyword, highlightKeyword] = screen.getAllByRole("link", { name: "funny" });
        expect(highlightKeyword).toHaveAttribute("href", "/artists/triples/highlights?q=funny");
        await second.user.click(videoKeyword);
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos");
        expect(screen.getByTestId("current-search").textContent).toBe("?q=funny");
        expect(screen.getByRole("searchbox", { name: "Search videos" })).toHaveValue("funny");
        expect(screen.getByRole("button", { name: "All videos (1)" })).toHaveAttribute("aria-expanded", "true");
        second.unmount();

        // A keyword of a highlight searches the highlights.
        const third = await renderRoute("/artists/triples/videos/2026/21");
        await third.user.click(screen.getAllByRole("link", { name: "funny" })[1]);
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/highlights");
        expect(screen.getByRole("searchbox", { name: "Search highlights" })).toHaveValue("funny");
        expect(within(screen.getByRole("list", { name: "All tripleS highlights" })).getByText("Funny Face")).toBeInTheDocument();
    });

    test("sends an old keyword page to the videos searched for the keyword", async ({ worker }) => {
        startBackend(worker);
        await renderRoute("/artists/triples/keywords/bickering");

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/videos"));
        expect(screen.getByTestId("current-search").textContent).toBe("?q=bickering");
    });

    test("links members by name and opens them from that URL", async ({ worker }) => {
        startBackend(worker, { artists: [{ ...tripleS, members: [member({ id: 22, name: "Chae Won" })] }] });
        const { user } = await renderRoute("/artists/triples/members");

        const video = screen.getByRole("link", { name: /Chae Won/ });
        expect(video).toHaveAttribute("href", "/artists/triples/members/chae-won");

        await user.click(video);
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/chae-won");
        expect(screen.queryByText("Member not found")).not.toBeInTheDocument();
    });

    test("shows the member instead of the artist in the page header, with a card that opens the details", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi", aliases: ["연지", "Kong Yeonji"] });
        startBackend(worker, { artists: [{ ...tripleS, members: [yeonJi] }] });
        const { user } = await renderRoute("/artists/triples/members/yeonji");

        // The card already shows the name, so the heading is only for screen readers.
        expect(screen.getByRole("heading", { level: 1, name: "YeonJi" })).toHaveClass("sr-only");
        expect(screen.queryByRole("heading", { name: "tripleS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Edit artist" })).not.toBeInTheDocument();
        // The facts and "Edit member" are on the details page.
        expect(screen.queryByRole("button", { name: "Edit member" })).not.toBeInTheDocument();
        // The breadcrumb leads back to the artist and to the members page.
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Artists" })).toHaveAttribute("href", "/artists");
        expect(within(breadcrumb).getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(within(breadcrumb).getByRole("link", { name: "Members" })).toHaveAttribute("href", "/artists/triples/members");
        expect(within(breadcrumb).getByText("YeonJi")).toHaveAttribute("aria-current", "page");

        // Status, videos, highlights and aliases.
        await user.click(screen.getByRole("link", { name: /^YeonJi\s*4 details$/ }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/yeonji/details");
        expect(await screen.findByRole("heading", { level: 1, name: "YeonJi details" })).toHaveClass("sr-only");
        expect(screen.getByRole("button", { name: "Edit member" })).toBeInTheDocument();
        expect(await screen.findByText("No keywords yet")).toBeInTheDocument();
        const detailsBreadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(detailsBreadcrumb).getByRole("link", { name: "YeonJi" })).toHaveAttribute("href", "/artists/triples/members/yeonji");
        expect(within(detailsBreadcrumb).getByText("Details")).toHaveAttribute("aria-current", "page");
        expect(detailValue("Status")).toHaveTextContent("Active");
        expect(detailValue("Aliases")).toHaveTextContent("연지, Kong Yeonji");
    });

    test("shows the other groups of a member in the details and links to them", async ({ worker }) => {
        const heeJin = member({
            id: 22,
            name: "HeeJin",
            otherGroups: [{ artistId: 2, artistName: "ARTMS", artistStatus: "active", memberName: "HeeJin", memberStatus: "active" }],
        });
        startBackend(worker, { artists: [{ ...tripleS, members: [heeJin] }, makeArtist({ id: 2, name: "ARTMS" })] });
        await renderRoute("/artists/triples/members/heejin/details");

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
        const { user } = await renderRoute("/artists/triples/members/yeonji/details");

        await user.click(screen.getByRole("button", { name: "Edit member" }));
        const dialog = await screen.findByRole("dialog");
        const nameInput = within(dialog).getByLabelText("Display name");
        expect(nameInput).toHaveValue("YeonJi");
        expect(within(dialog).getByLabelText("Search aliases (comma-separated)")).toHaveValue("연지");

        await user.clear(nameInput);
        await user.type(nameInput, "Kong YeonJi");
        await user.click(within(dialog).getByRole("button", { name: "Save member" }));

        await waitFor(() => {
            expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/kong-yeonji/details");
        });
        expect(backend.artists[0].members[0]).toMatchObject({ id: 22, name: "Kong YeonJi", status: "active", aliases: ["연지"] });
        // The renamed member is found under the new URL.
        expect(await screen.findByRole("heading", { level: 1, name: "Kong YeonJi details" })).toBeInTheDocument();
    });

    test("adds a picture to a member from the edit dialog and shows it on the members page", async ({ worker }) => {
        const yeonJi = member({ id: 22, name: "YeonJi" });
        const backend = startBackend(worker, { artists: [{ ...tripleS, members: [yeonJi] }] });
        const { user } = await renderRoute("/artists/triples/members/yeonji/details");

        await user.click(screen.getByRole("button", { name: "Edit member" }));
        const dialog = await screen.findByRole("dialog");
        await user.type(within(dialog).getByLabelText("Picture link"), "https://kprofiles.com/yeonji.jpg");
        await user.click(within(dialog).getByRole("button", { name: "Save member" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        const imageFile = backend.artists[0].members[0].imageFile;
        expect(imageFile).toBeTruthy();

        await user.click(within(screen.getByRole("navigation", { name: "breadcrumb" })).getByRole("link", { name: "Members" }));
        expect(await screen.findByRole("img", { name: "Picture of YeonJi" })).toHaveAttribute("src", `/api/images/${imageFile}`);
    });

    test.for(["/artists/triples/members/nobody", "/artists/triples/members/nobody/details"])("shows not found for an unknown member slug at %s", async (path, { worker }) => {
        startBackend(worker);
        await renderRoute(path);

        expect(screen.getByText("Member not found")).toBeInTheDocument();
    });

    test("shows loading instead of claiming the artist is missing", async ({ worker }) => {
        startBackend(worker);
        // Added last, so it answers before the backend.
        worker.use(http.get("/artists", () => delay("infinite")));
        renderRouteWithoutWaiting("/artists/triples");

        expect(await screen.findByRole("status")).toHaveTextContent("Loading artists");
    });
});
