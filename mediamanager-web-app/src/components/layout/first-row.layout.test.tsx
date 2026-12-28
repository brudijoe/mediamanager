// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { cleanup, screen } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import type { ReactNode } from "react";
import { ArtistsPage } from "@/routes/artists/artists-page";
import { CoveragePage } from "@/routes/coverage/coverage-page";
import { EntertainmentPage } from "@/routes/entertainment/entertainment-page";
import { TagsPage } from "@/routes/tags/tags-page";
import { MusicPage } from "@/routes/music/music-page";
import { OverviewPage } from "@/routes/overview/overview-page";
import { VideosPage } from "@/routes/videos/videos-page";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist, makeMember } from "@/testing/msw/artists";
import { createEntertainmentBackend, makeEntertainmentChannel } from "@/testing/msw/entertainment";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { http } from "@/testing/msw/http";
import { createNewVideoBackend, makeNewVideo } from "@/testing/msw/new-videos";
import { createSubscriptionBackend } from "@/testing/msw/subscriptions";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { pageContainerClassName } from "./page-container";

function startBackend(worker: SetupWorker) {
    worker.use(
        ...createArtistBackend([makeArtist({ id: 1, name: "tripleS", members: [makeMember({ id: 1, name: "ChaeYeon" })] })]).handlers,
        ...createVideoBackend([{ ...testVideo, id: 1, artistId: 1, status: "watching", title: "Watching video" }]).handlers,
        ...createNewVideoBackend([makeNewVideo({ title: "New video" }), makeNewVideo({ youtubeVideoId: "second", youtubeChannelId: "UCother" })]).handlers,
        ...createSubscriptionBackend([]).handlers,
        ...createAlbumBackend([makeAlbum({ id: 1, artistId: 1, status: "listening" })]).handlers,
        ...createEntertainmentBackend([makeEntertainmentChannel()]).handlers,
        ...createKeywordBackend([makeKeyword({ id: 1, name: "funny", groups: ["artists"], videoCount: 1, highlightCount: 0 })]).handlers,
    );
}

/** Top of the page's first card, measured from the top of the page content. */
async function firstCardTop(worker: SetupWorker, width: number, pageElement: ReactNode, cardText: RegExp) {
    startBackend(worker);
    await page.viewport(width, 900);
    renderWithQueryClient(
        <div data-testid="content" className={pageContainerClassName}>
            <MemoryRouter>{pageElement}</MemoryRouter>
        </div>,
    );
    const card = (await screen.findAllByText(cardText))[0].closest('[data-slot="card"]') as HTMLElement;
    const top = card.getBoundingClientRect().top - screen.getByTestId("content").getBoundingClientRect().top;
    cleanup();
    return top;
}

describe("First row of the pages", () => {
    // Videos, Music and the Overview start with a heading, the artists page with its search, tags
    // and coverage with their breadcrumb. The first card must start at the same height, so nothing jumps.
    test.for([432, 1920])("starts the first card at the same height on every page at %i px", async (width, { worker }) => {
        const artists = await firstCardTop(worker, width, <ArtistsPage />, /^tripleS$/);
        const videos = await firstCardTop(worker, width, <VideosPage />, /^Watching video$/);
        const overview = await firstCardTop(worker, width, <OverviewPage />, /^New video$/);
        const music = await firstCardTop(worker, width, <MusicPage />, /tripleS/);
        const tags = await firstCardTop(worker, width, <TagsPage />, /^Keywords$/);
        const entertainment = await firstCardTop(worker, width, <EntertainmentPage />, /^BeHaind$/);
        const coverage = await firstCardTop(worker, width, <CoveragePage />, /^All coverage$/);

        // The 32px first row, then the 12px gap of the page's space-y-3.
        expect(artists).toBe(44);
        expect({ videos, overview, music, tags, coverage }).toEqual({ videos: artists, overview: artists, music: artists, tags: artists, coverage: artists });
        expect(entertainment).toBe(artists);
    });

    test("starts the loading placeholder of the first card at the same height", async ({ worker }) => {
        const artists = await firstCardTop(worker, 1920, <ArtistsPage />, /^tripleS$/);

        startBackend(worker);
        // Added last, so it answers before the backend.
        worker.use(http.get("/videos", () => delay("infinite")));
        renderWithQueryClient(
            <div data-testid="content" className={pageContainerClassName}>
                <MemoryRouter><VideosPage /></MemoryRouter>
            </div>,
        );
        const loading = await screen.findByRole("status", { name: "Loading videos" });
        // The placeholder card is hidden from screen readers, so it has no role to find it by.
        const card = loading.querySelector('[data-slot="card"]')!;
        const top = card.getBoundingClientRect().top - screen.getByTestId("content").getBoundingClientRect().top;
        expect(top).toBe(artists);
    });
});
