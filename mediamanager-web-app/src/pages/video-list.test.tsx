import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { page } from "vitest/browser";
import { afterEach, describe, expect } from "vitest";
import type { VideoDto } from "@/types/types";
import { pageContainerClassName } from "@/components/layout/page-container";
import { queryKeys } from "@/hooks/query-keys";
import { testKeywords } from "@/testing/keyword-fixtures";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { createTestQueryClient, renderWithQueryClient } from "@/testing/render-with-query-client";
import { pickDate } from "@/testing/pick-date";
import { VideoList } from "./video-list";

const video: VideoDto = {
    id: 1,
    url: "https://youtube.com/watch?v=first",
    thumbnailUrl: "https://i.ytimg.com/vi/first/hqdefault.jpg",
    refreshRemainingMs: 0,
    title: "First video",
    description: null,
    channelName: null,
    channelId: null,
    publishedAt: null,
    englishSubtitles: null,
    subtitleCheckedAt: null,
    subtitleCheckFailed: false,
    positionSeconds: null,
    durationSeconds: null,
    rating: null,
    status: "to-watch",
    artistId: 1,
    artistName: "tripleS",
    isCollaboration: false,
    keywords: [],
    members: [{
        id: 1,
        name: "SooMin",
        status: "active",
        aliases: ["Kim Soo-min"],
        artistName: "tripleS",
    }],
    highlights: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const tripleS = makeArtist({
    id: 1,
    members: [makeMember({ id: 1, artistId: 1, name: "SooMin", aliases: ["Kim Soo-min"] })],
});

// Starts the fake backend with these videos, plus the keywords and artists the dialogs load.
function startBackend(worker: SetupWorker, videos: VideoDto[]) {
    const backend = createVideoBackend(videos);
    worker.use(...backend.handlers, ...createKeywordBackend(testKeywords).handlers, artistsHandler([tripleS]));
    return backend;
}

describe("VideoList", () => {
    test("shows the videos of a tab without a search field", async ({ worker }) => {
        startBackend(worker, [video]);
        renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        expect(await screen.findByTestId("video-card-1")).toBeInTheDocument();
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    });

    test("shows loading cards while videos are pending", async ({ worker }) => {
        worker.use(http.get("/videos", () => delay("infinite")));

        renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        const loading = await screen.findByRole("status", { name: "Loading videos" });
        expect(loading.querySelectorAll('[data-slot="card"]')).toHaveLength(2);
    });

    test("shows an empty state when there are no videos", async ({ worker }) => {
        startBackend(worker, []);
        renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
    });

    test("renders videos and deletes only after confirmation", async ({ worker }) => {
        const backend = startBackend(worker, [video]);
        const { user } = renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        const card = await screen.findByTestId("video-card-1");
        expect(within(card).getByText("First video")).toBeInTheDocument();
        expect(within(card).queryByRole("link", { name: "First video" })).not.toBeInTheDocument();

        await user.click(within(card).getByRole("button", { name: "Delete video" }));
        expect(backend.videos).toHaveLength(1);

        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));
        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(backend.videos).toEqual([]);
    });

    test("keeps the refresh countdown when cached videos are shown again", () => {
        // Loaded a minute ago with 5 minutes left, so 4 minutes are left now.
        const queryClient = createTestQueryClient();
        queryClient.setQueryData(queryKeys.videos, [{ ...video, refreshRemainingMs: 300_000 }], {
            updatedAt: Date.now() - 60_000,
        });
        renderWithQueryClient(<VideoList filterStatus="to-watch" />, queryClient);

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    test("rechecks metadata for an individual saved video", async ({ worker }) => {
        startBackend(worker, [video]);
        const { user } = renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        await user.click(await screen.findByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        // The fake backend finds English subtitles; the reloaded list shows them.
        expect(await screen.findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test("moves a video to watched after collecting its description, rating, and artist", async ({ worker }) => {
        const backend = startBackend(worker, [video]);
        const { user } = renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        await user.click(await screen.findByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Watched" }));
        await pickDate(user, "Published on", "2025-12-01");
        await user.type(screen.getByRole("textbox", { name: "Description" }), "Funny moment");
        await user.click(screen.getByRole("radio", { name: "8 Very good" }));
        await user.click(screen.getByRole("button", { name: "Save as watched" }));

        // Watched videos leave the To-Watch list.
        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(backend.videos[0]).toMatchObject({
            description: "Funny moment",
            publishedAt: "2025-12-01",
            rating: 8,
            status: "watched",
            artistId: 1,
            members: [expect.objectContaining({ id: 1 })],
        });
    });

    test("keeps watched videos out of the To-Watch list", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watched" }]);
        renderWithQueryClient(<VideoList filterStatus="to-watch" />);

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(screen.queryByTestId("video-card-1")).not.toBeInTheDocument();
    });
});

describe("VideoList layout on different screens", () => {
    // A gray 16:9 picture, so the thumbnail gets its real height without loading from YouTube.
    const thumbnailUrl = `data:image/svg+xml,${encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="gray"/></svg>',
    )}`;
    // The widest controls row: a running countdown and a video longer than an hour.
    const watchingVideo: VideoDto = {
        ...video,
        thumbnailUrl,
        status: "watching",
        englishSubtitles: false,
        positionSeconds: 3754,
        durationSeconds: 5193,
        refreshRemainingMs: 120_000,
    };

    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
    });

    /** Renders the list like on the page (with its padding) at the given screen width. */
    async function renderOnScreen(worker: SetupWorker, width: number, videoCount = 2) {
        // Sizes and hiding need the real layout, so load the app styles.
        await import("@/index.css");
        await page.viewport(width, 900);
        const videos = [watchingVideo, { ...watchingVideo, id: 2 }].slice(0, videoCount);
        startBackend(worker, videos);
        renderWithQueryClient(
            <div className={pageContainerClassName}>
                <VideoList filterStatus="watching" />
            </div>,
        );
        for (const image of await screen.findAllByRole("img", { name: "Thumbnail for First video" }) as HTMLImageElement[]) {
            await waitFor(() => expect(image.naturalWidth).toBeGreaterThan(0));
        }
        return screen.getAllByTestId("video-card-actions")[0];
    }

    function topOf(element: HTMLElement) {
        return element.getBoundingClientRect().top;
    }

    test("combines copy link and subtitles into one button on a 320px phone, in one row", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 320);
        const status = within(actions).getByRole("combobox", { name: "Change status" });
        const subtitleMenu = within(actions).getByRole("button", { name: "No English subtitles found" });

        expect(subtitleMenu).toBeVisible();
        expect(within(actions).getByRole("button", { name: "Copy link to First video", hidden: true })).not.toBeVisible();
        expect(topOf(subtitleMenu)).toBe(topOf(status));
        // The duration is left out on phones to make room.
        expect(within(actions).getByRole("button", { name: /Change saved watch position/ })).toHaveTextContent("1:02:34");
        expect(within(actions).getByText(/1:26:33/)).not.toBeVisible();
    });

    test("keeps the play icon above the timeline on a 320px phone", async ({ worker }) => {
        await renderOnScreen(worker, 320);

        const card = screen.getByTestId("video-card-1");
        const playIcon = within(card).getByTestId("play-icon-area").firstElementChild as HTMLElement;
        const track = within(card).getByRole("progressbar", { name: "Watch progress" })
            .querySelector("[data-slot=progress-track]") as HTMLElement;
        expect(playIcon.getBoundingClientRect().bottom).toBeLessThan(track.getBoundingClientRect().top);
    });

    test.for([
        { width: 640, columns: 1 },
        { width: 1024, columns: 2 },
    ])("shows separate buttons and the full time in one row at $width px ($columns column(s))", async ({ width, columns }, { worker }) => {
        const actions = await renderOnScreen(worker, width);
        const status = within(actions).getByRole("combobox", { name: "Change status" });
        const subtitlePill = within(actions).getByRole("button", { name: /available in 02:00/ });

        expect(within(actions).getByRole("button", { name: "No English subtitles found", hidden: true })).not.toBeVisible();
        expect(within(actions).getByRole("button", { name: "Copy link to First video" })).toBeVisible();
        expect(topOf(subtitlePill)).toBe(topOf(status));
        expect(within(actions).getByText(/1:26:33/)).toBeVisible();

        const [firstCard, secondCard] = [screen.getByTestId("video-card-1"), screen.getByTestId("video-card-2")];
        const sideBySide = topOf(firstCard) === topOf(secondCard);
        expect(sideBySide).toBe(columns === 2);
    });

    test("shows two videos side by side from 1024px", async ({ worker }) => {
        await renderOnScreen(worker, 1024);

        const first = screen.getByTestId("video-card-1").getBoundingClientRect();
        const second = screen.getByTestId("video-card-2").getBoundingClientRect();
        expect(second.top).toBe(first.top);
        expect(second.left).toBeGreaterThan(first.right);
    });

    test("lets a single video take the whole width at 1024px", async ({ worker }) => {
        await renderOnScreen(worker, 1024, 1);

        const card = screen.getByTestId("video-card-1");
        const list = card.parentElement as HTMLElement;
        expect(card.getBoundingClientRect().width).toBe(list.getBoundingClientRect().width);
    });

    test("stops a single video at 1024px wide on large screens", async ({ worker }) => {
        await renderOnScreen(worker, 1440, 1);

        expect(screen.getByTestId("video-card-1").getBoundingClientRect().width).toBe(1024);
    });

    // The player look only changes the background: icons keep shadcn's size for each button size.
    test("keeps shadcn's icon sizes in the controls on the thumbnail", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 1024);

        const icons = within(actions).getByRole("button", { name: "Copy link to First video" }).querySelectorAll("svg");
        expect(icons).toHaveLength(1);
        // size="icon-sm"
        expect(icons[0].getBoundingClientRect().width).toBe(16);
        const pillIcons = within(actions).getByRole("button", { name: /available in 02:00/ }).querySelectorAll("svg");
        for (const icon of pillIcons) {
            // size="sm"
            expect(icon.getBoundingClientRect().width).toBe(14);
        }
    });
});
