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
import { VideoBoard } from "./video-board";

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
    subtitlesNeeded: true,
    positionSeconds: null,
    durationSeconds: null,
    rating: null,
    skipped: false,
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

describe("VideoBoard", () => {
    test("shows Watching and To-Watch at once, each with its count", async ({ worker }) => {
        startBackend(worker, [
            { ...video, id: 1, status: "watching" },
            { ...video, id: 2, status: "to-watch" },
            { ...video, id: 3, status: "to-watch" },
            { ...video, id: 4, status: "watched" },
        ]);
        renderWithQueryClient(<VideoBoard />);

        const watching = await screen.findByRole("region", { name: "Watching 1" });
        const toWatch = screen.getByRole("region", { name: "To-Watch 2" });
        expect(within(watching).getByTestId("video-card-1")).toBeInTheDocument();
        expect(within(toWatch).getByTestId("video-card-2")).toBeInTheDocument();
        expect(within(toWatch).getByTestId("video-card-3")).toBeInTheDocument();
        // Watched videos live on the artist page.
        expect(screen.queryByTestId("video-card-4")).not.toBeInTheDocument();
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    test("shows loading cards while videos are pending", async ({ worker }) => {
        worker.use(http.get("/videos", () => delay("infinite")));

        renderWithQueryClient(<VideoBoard />);

        const loading = await screen.findByRole("status", { name: "Loading videos" });
        expect(loading.querySelectorAll('[data-slot="card"]')).toHaveLength(3);
    });

    test("shows one empty state when no video is open", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watched" }]);
        renderWithQueryClient(<VideoBoard />);

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: /Watching/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: /To-Watch/ })).not.toBeInTheDocument();
    });

    test("shows an empty state in the column that has no videos", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch" }]);
        renderWithQueryClient(<VideoBoard />);

        const watching = await screen.findByRole("region", { name: "Watching 0" });
        expect(within(watching).getByText("Not watching anything")).toBeInTheDocument();
    });

    test("shows an empty state when nothing is left to watch", async ({ worker }) => {
        // With a duration: otherwise the card refreshes on its own, and that request
        // could reach the next test's backend after this test has ended.
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        renderWithQueryClient(<VideoBoard />);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 0" });
        expect(within(toWatch).getByText("No videos to watch yet")).toBeInTheDocument();
    });

    test("puts status, subtitles and delete of a video to watch on its thumbnail, like on the Watching card", async ({ worker }) => {
        // With a duration, so the board does not start a refresh on its own.
        startBackend(worker, [{ ...video, status: "to-watch", durationSeconds: 600 }]);
        renderWithQueryClient(<VideoBoard />);

        const card = await screen.findByTestId("video-card-1");
        const controls = within(within(card).getByTestId("video-card-thumbnail")).getByTestId("video-card-actions");
        expect(within(controls).getByRole("combobox", { name: "Change status" })).toBeInTheDocument();
        const subtitles = within(controls).getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" });
        const deleteButton = within(controls).getByRole("button", { name: /Delete/ });
        // Subtitles left of delete, so delete stays the last item.
        expect(subtitles.compareDocumentPosition(deleteButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("rechecks the subtitles of a video to watch", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch", durationSeconds: 600 }]);
        const { user } = renderWithQueryClient(<VideoBoard />);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 1" });
        await user.click(within(toWatch).getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        // The fake backend finds English subtitles; the reloaded list shows them.
        expect(await within(toWatch).findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test("shows the subtitle status of a video to watch without a thumbnail left of delete", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch", thumbnailUrl: null, englishSubtitles: true }]);
        renderWithQueryClient(<VideoBoard />);

        const card = await screen.findByTestId("video-card-1");
        const subtitles = within(card).getByRole("img", { name: "English subtitles available" });
        const deleteButton = within(card).getByRole("button", { name: /Delete/ });
        expect(subtitles.compareDocumentPosition(deleteButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("keeps status and delete of a video to watch without a thumbnail below its title", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch", thumbnailUrl: null }]);
        renderWithQueryClient(<VideoBoard />);

        const card = await screen.findByTestId("video-card-1");
        expect(within(card).queryByTestId("video-card-thumbnail")).not.toBeInTheDocument();
        const title = within(card).getByRole("heading", { name: "First video" });
        const status = within(card).getByRole("combobox", { name: "Change status" });
        expect(title.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(within(card).getByRole("button", { name: /Delete/ })).toBeInTheDocument();
    });

    test("offers Add link below the last video to watch", async ({ worker }) => {
        startBackend(worker, [{ ...video, id: 2 }, { ...video, id: 3 }]);
        renderWithQueryClient(<VideoBoard />);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 2" });
        const addButton = within(toWatch).getByRole("button", { name: "Add link" });
        const lastCard = within(toWatch).getByTestId("video-card-3");
        expect(lastCard.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("offers Add link below the empty To-Watch column", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        renderWithQueryClient(<VideoBoard />);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 0" });
        const emptyState = within(toWatch).getByText("No videos to watch yet");
        const addButton = within(toWatch).getByRole("button", { name: "Add link" });
        expect(emptyState.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        // Only one place to add, so the page needs no toolbar row.
        expect(screen.getAllByRole("button", { name: "Add link" })).toHaveLength(1);
    });

    test("offers Add link in the empty state when no video is open", async ({ worker }) => {
        startBackend(worker, []);
        const { user } = renderWithQueryClient(<VideoBoard />);

        await user.click(await screen.findByRole("button", { name: "Add link" }));

        expect(await screen.findByRole("dialog", { name: "Add a YouTube video" })).toBeInTheDocument();
    });

    test("shows a video to watch as a compact row and deletes it only after confirmation", async ({ worker }) => {
        const backend = startBackend(worker, [video]);
        const { user } = renderWithQueryClient(<VideoBoard />);

        const card = await screen.findByTestId("video-card-1");
        expect(within(card).getByRole("heading", { name: "First video" })).toBeInTheDocument();
        // The compact row leaves out the player controls of a video being watched.
        expect(within(card).queryByRole("button", { name: /Copy link/ })).not.toBeInTheDocument();

        await user.click(within(card).getByRole("button", { name: "Delete video" }));
        expect(backend.videos).toHaveLength(1);

        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));
        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(backend.videos).toEqual([]);
    });

    test("moves a video to Watching when its status changes", async ({ worker }) => {
        // With a duration: a watching video without one refreshes itself, and that late
        // request would reach the fake backend of the next test.
        startBackend(worker, [{ ...video, durationSeconds: 600 }]);
        const { user } = renderWithQueryClient(<VideoBoard />);

        await user.click(await screen.findByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Watching" }));

        const watching = await screen.findByRole("region", { name: "Watching 1" });
        expect(within(watching).getByTestId("video-card-1")).toBeInTheDocument();
        expect(screen.getByRole("region", { name: "To-Watch 0" })).toBeInTheDocument();
    });

    test("keeps the refresh countdown when cached videos are shown again", () => {
        // Loaded a minute ago with 5 minutes left, so 4 minutes are left now.
        const queryClient = createTestQueryClient();
        queryClient.setQueryData(queryKeys.videos, [{ ...video, status: "watching", durationSeconds: 600, refreshRemainingMs: 300_000 }], {
            updatedAt: Date.now() - 60_000,
        });
        renderWithQueryClient(<VideoBoard />, queryClient);

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    test("rechecks metadata for an individual video being watched", async ({ worker }) => {
        // With a duration, so the card does not start a refresh on its own.
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        const { user } = renderWithQueryClient(<VideoBoard />);

        await user.click(await screen.findByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        // The fake backend finds English subtitles; the reloaded list shows them.
        expect(await screen.findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test.for(["to-watch", "watching"] as const)(
        "moves a %s video to watched after collecting its description, rating, and artist",
        async (status, { worker }) => {
            const backend = startBackend(worker, [{ ...video, status, durationSeconds: 600 }]);
            const { user } = renderWithQueryClient(<VideoBoard />);

            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            // The status was picked on the card already, so the dialog does not ask for it again.
            const dialog = await screen.findByRole("dialog", { name: "Complete watched video details" });
            expect(within(dialog).queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
            await pickDate(user, "Published on", "2025-12-01");
            // The description starts as "Channel - Title"; this one is typed by hand.
            await user.clear(screen.getByRole("textbox", { name: "Description" }));
            await user.type(screen.getByRole("textbox", { name: "Description" }), "Funny moment");
            await user.click(screen.getByRole("radio", { name: "8" }));
            await user.click(screen.getByRole("button", { name: "Save as watched" }));

            // Watched videos leave the page.
            expect(await screen.findByText("No videos yet")).toBeInTheDocument();
            expect(backend.videos[0]).toMatchObject({
                description: "Funny moment",
                publishedAt: "2025-12-01",
                rating: 8,
                status: "watched",
                artistId: 1,
                members: [expect.objectContaining({ id: 1 })],
            });
        },
    );
});

describe("VideoBoard layout on different screens", () => {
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

    /** Renders the board like on the page (with its padding) at the given screen width. */
    async function renderOnScreen(worker: SetupWorker, width: number, videoCount = 2) {
        // Sizes and hiding need the real layout, so load the app styles.
        await import("@/index.css");
        await page.viewport(width, 900);
        const videos = [watchingVideo, { ...watchingVideo, id: 2 }].slice(0, videoCount);
        startBackend(worker, [...videos, { ...video, id: 3, title: "Next video" }]);
        renderWithQueryClient(
            <div className={pageContainerClassName}>
                <VideoBoard />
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

    test("combines copy link and subtitles into one button on a 320px phone", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 320);
        const subtitleMenu = within(actions).getByRole("button", { name: "No English subtitles found" });

        expect(subtitleMenu).toBeVisible();
        expect(within(actions).getByRole("button", { name: "Copy link to First video", hidden: true })).not.toBeVisible();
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
        { width: 1024, columns: 1 },
        { width: 1536, columns: 2 },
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

    test("puts To-Watch below Watching on a tablet", async ({ worker }) => {
        await renderOnScreen(worker, 768, 1);

        const watching = screen.getByRole("region", { name: "Watching 1" }).getBoundingClientRect();
        const toWatch = screen.getByRole("region", { name: "To-Watch 1" }).getBoundingClientRect();
        expect(toWatch.top).toBeGreaterThan(watching.bottom);
    });

    test("puts To-Watch in a column right of Watching from 1024px", async ({ worker }) => {
        await renderOnScreen(worker, 1024, 1);

        const watching = screen.getByRole("region", { name: "Watching 1" }).getBoundingClientRect();
        const toWatch = screen.getByRole("region", { name: "To-Watch 1" }).getBoundingClientRect();
        expect(toWatch.top).toBe(watching.top);
        expect(toWatch.left).toBeGreaterThan(watching.right);
        expect(toWatch.width).toBe(320);
        // A single video fills the space next to the column.
        expect(screen.getByTestId("video-card-1").getBoundingClientRect().width).toBe(watching.width);
    });

    test("puts the channel above the title of a video being watched", async ({ worker }) => {
        await renderOnScreen(worker, 320, 1);

        const card = screen.getByTestId("video-card-1");
        const channelLine = within(card).getByText("Channel unavailable").getBoundingClientRect();
        const title = within(card).getByRole("heading", { name: "First video" }).getBoundingClientRect();
        expect(title.top).toBeGreaterThanOrEqual(channelLine.bottom);
    });

    // Delete always sits right of the combined button; on a 320px phone both move to a second row together.
    test("keeps delete right of the combined button in a second row on a 320px phone", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 320, 1);

        const status = within(actions).getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const subtitleMenu = within(actions).getByRole("button", { name: "No English subtitles found" }).getBoundingClientRect();
        const deleteButton = within(actions).getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(subtitleMenu.top).toBeGreaterThan(status.bottom);
        expect(deleteButton.top).toBe(subtitleMenu.top);
        expect(deleteButton.left).toBeGreaterThan(subtitleMenu.right);
    });

    test("keeps all thumbnail controls in one row with delete right of the combined button on a 450px phone", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 432, 1);

        const status = within(actions).getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const subtitleMenu = within(actions).getByRole("button", { name: "No English subtitles found" }).getBoundingClientRect();
        const deleteButton = within(actions).getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(subtitleMenu.top).toBe(status.top);
        expect(deleteButton.top).toBe(status.top);
        expect(deleteButton.left).toBeGreaterThan(subtitleMenu.right);
    });

    test("puts delete as the last control in the row on the thumbnail from 640px", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 640, 1);

        const status = within(actions).getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const copyLink = within(actions).getByRole("button", { name: "Copy link to First video" }).getBoundingClientRect();
        const deleteButton = within(actions).getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(deleteButton.top).toBe(status.top);
        expect(deleteButton.left).toBeGreaterThan(copyLink.right);
    });

    test("outlines delete on the thumbnail like the other controls there", async ({ worker }) => {
        const actions = await renderOnScreen(worker, 640, 1);

        const copyLink = getComputedStyle(within(actions).getByRole("button", { name: "Copy link to First video" }));
        const deleteButton = getComputedStyle(within(actions).getByRole("button", { name: "Delete video" }));
        expect(parseFloat(deleteButton.borderTopWidth)).toBeGreaterThan(0);
        expect(deleteButton.borderTopColor).toBe(copyLink.borderTopColor);
        expect(deleteButton.backgroundColor).toBe(copyLink.backgroundColor);
    });

    test("puts status and delete of a video to watch on its thumbnail and the names below it on a 320px phone", async ({ worker }) => {
        await renderOnScreen(worker, 320, 1);

        const card = screen.getByTestId("video-card-3");
        const title = within(card).getByRole("heading", { name: "Next video" }).getBoundingClientRect();
        const thumbnail = (card.querySelector("img") as HTMLImageElement).getBoundingClientRect();
        const status = within(card).getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(title.top).toBeGreaterThan(thumbnail.bottom);
        // Status and delete sit in the bar at the bottom of the thumbnail.
        expect(status.top).toBeGreaterThan(thumbnail.top);
        expect(status.bottom).toBeLessThanOrEqual(thumbnail.bottom);
        // Delete sits in the status row, at the right edge.
        expect(deleteButton.top + deleteButton.height / 2).toBeCloseTo(status.top + status.height / 2, 0);
        expect(deleteButton.left).toBeGreaterThan(status.right);
        expect(deleteButton.right).toBeLessThanOrEqual(thumbnail.right);
    });

    // The widest row: the refresh countdown runs next to the status and delete.
    async function renderToWatchWithCountdown(worker: SetupWorker, width: number) {
        await import("@/index.css");
        await page.viewport(width, 900);
        startBackend(worker, [{ ...video, thumbnailUrl, englishSubtitles: false, refreshRemainingMs: 120_000 }]);
        renderWithQueryClient(<div className={pageContainerClassName}><VideoBoard /></div>);

        const card = await screen.findByTestId("video-card-1");
        return {
            thumbnail: within(card).getByTestId("video-card-thumbnail").getBoundingClientRect(),
            status: within(card).getByRole("combobox", { name: "Change status" }).getBoundingClientRect(),
            subtitles: within(card).getByRole("button", { name: /available in 02:00/ }).getBoundingClientRect(),
            deleteButton: within(card).getByRole("button", { name: "Delete video" }).getBoundingClientRect(),
        };
    }

    function middleOf(box: DOMRect) {
        return box.top + box.height / 2;
    }

    test("keeps status, subtitles with countdown and delete of a video to watch in one row on the phone", async ({ worker }) => {
        const { thumbnail, status, subtitles, deleteButton } = await renderToWatchWithCountdown(worker, 432);

        expect(middleOf(subtitles)).toBeCloseTo(middleOf(status), 0);
        expect(middleOf(deleteButton)).toBeCloseTo(middleOf(status), 0);
        expect(subtitles.left).toBeGreaterThan(status.right);
        expect(deleteButton.left).toBeGreaterThan(subtitles.right);
        expect(deleteButton.right).toBeLessThanOrEqual(thumbnail.right);
    });

    test("wraps subtitles and delete of a video to watch together on a 320px phone", async ({ worker }) => {
        const { thumbnail, subtitles, deleteButton } = await renderToWatchWithCountdown(worker, 320);

        // Too narrow for the countdown: both move below the status, delete still last.
        expect(middleOf(deleteButton)).toBeCloseTo(middleOf(subtitles), 0);
        expect(deleteButton.left).toBeGreaterThan(subtitles.right);
        expect(subtitles.left).toBeGreaterThanOrEqual(thumbnail.left);
        expect(deleteButton.right).toBeLessThanOrEqual(thumbnail.right);
    });

    test("shows the whole title of a video to watch, however long", async ({ worker }) => {
        await import("@/index.css");
        const longTitle = "A very long video title ".repeat(8).trim();
        startBackend(worker, [{ ...video, title: longTitle }]);
        renderWithQueryClient(<div className="w-80"><VideoBoard /></div>);

        const title = await screen.findByRole("heading", { name: longTitle });
        // Not cut off: the box is as high as the text inside it.
        expect(title.scrollHeight).toBe(title.clientHeight);
        // More than the two lines it was cut to before.
        const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
        expect(title.getBoundingClientRect().height).toBeGreaterThan(2 * lineHeight);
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
