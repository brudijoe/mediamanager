// Sizes and hiding need the real layout, so load the app styles (for every test of this file).
import "@/index.css";
import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { afterEach, describe, expect } from "vitest";
import type { VideoDto } from "@/types/types";
import { pageContainerClassName } from "@/components/layout/page-container";
import { testKeywords } from "@/testing/keyword-fixtures";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { VideoBoard } from "./video-board";

// A video without channel, subtitle check or rating yet, like a link that was just added.
const video: VideoDto = {
    ...testVideo,
    description: null,
    channelName: null,
    channelId: null,
    publishedAt: null,
    englishSubtitles: null,
    subtitleCheckedAt: null,
    durationSeconds: null,
    rating: null,
    isCollaboration: false,
    keywords: [],
};

const tripleS = makeArtist({
    id: 1,
    members: [makeMember({ id: 1, artistId: 1, name: "SooMin" })],
});

// Starts the fake backend with these videos, plus the keywords and artists the dialogs load.
function startBackend(worker: SetupWorker, videos: VideoDto[]) {
    worker.use(...createVideoBackend(videos).handlers, ...createKeywordBackend(testKeywords).handlers, artistsHandler([tripleS]));
}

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
    async function renderOnScreen(worker: SetupWorker, width: number, videoCount = 2, artistsById: Record<number, VideoDto["artists"]> = {}) {
        const videos = [1, 2, 3].slice(0, videoCount).map((id) => ({ ...watchingVideo, id, artists: artistsById[id] ?? watchingVideo.artists }));
        startBackend(worker, [...videos, { ...video, id: 9, title: "Next video" }]);
        await page.viewport(width, 900);
        renderWithQueryClient(
            <div className={pageContainerClassName}>
                <MemoryRouter><VideoBoard /></MemoryRouter>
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

    function boxOf(videoId: number) {
        return screen.getByTestId(`video-card-${videoId}`).getBoundingClientRect();
    }

    test("shows the third video of an artist in the full width, so no gap is left", async ({ worker }) => {
        await renderOnScreen(worker, 1920, 3);

        expect(boxOf(2).top).toBe(boxOf(1).top);
        expect(boxOf(3).top).toBeGreaterThanOrEqual(boxOf(1).bottom);
        expect(boxOf(3).left).toBe(boxOf(1).left);
        expect(boxOf(3).right).toBe(boxOf(2).right);
    });

    test("shows the only video of a second artist in the full width, too", async ({ worker }) => {
        await renderOnScreen(worker, 1920, 3, { 3: [{ id: 2, name: "Yves" }] });

        expect(boxOf(2).top).toBe(boxOf(1).top);
        expect(boxOf(3).top).toBeGreaterThan(boxOf(1).bottom);
        expect(boxOf(3).left).toBe(boxOf(1).left);
        expect(boxOf(3).right).toBe(boxOf(2).right);
    });

    test("puts the cards of two artists with one video each side by side", async ({ worker }) => {
        await renderOnScreen(worker, 1920, 2, { 2: [{ id: 2, name: "Yves" }] });

        expect(boxOf(2).top).toBe(boxOf(1).top);
        expect(boxOf(2).left).toBeGreaterThan(boxOf(1).right);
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
        // A single video fills the space next to the column, in the card of its artist (8px on each side).
        expect(screen.getByTestId("video-card-1").getBoundingClientRect().width).toBe(watching.width - 16);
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

        const card = screen.getByTestId("video-card-9");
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
        startBackend(worker, [{ ...video, thumbnailUrl, englishSubtitles: false, refreshRemainingMs: 120_000 }]);
        await page.viewport(width, 900);
        renderWithQueryClient(<div className={pageContainerClassName}><MemoryRouter><VideoBoard /></MemoryRouter></div>);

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
        const longTitle = "A very long video title ".repeat(8).trim();
        startBackend(worker, [{ ...video, title: longTitle }]);
        renderWithQueryClient(<div className="w-80"><MemoryRouter><VideoBoard /></MemoryRouter></div>);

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
