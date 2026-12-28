// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import type { NewVideoDto } from "@/api/new-videos";
import { LinkRow, RowList } from "@/components/common/row-list";
import { pageContainerClassName } from "@/components/layout/page-container";
import { VideoThumbnail } from "@/routes/artists/components/videos/video-thumbnail";
import { createNewVideoBackend, makeNewVideo } from "@/testing/msw/new-videos";
import { createSubscriptionBackend } from "@/testing/msw/subscriptions";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { OverviewPage } from "./overview-page";

// The widest controls: the countdown until the subtitles can be checked again.
const countdown = { englishSubtitles: false, refreshRemainingMs: 120_000 };
const videos = [
    makeNewVideo({ title: "뮤비 찍으랬더니 영화 찍고 온 24인🎬(+비주얼 공격은 덤✨) | tripleS(트리플에스) ‘Andless’ MV Behind DAY 1", ...countdown }),
    makeNewVideo({ youtubeVideoId: "second", title: "SIGNAL", publishedAt: "2026-12-22T10:00:00.000Z", ...countdown }),
    makeNewVideo({ youtubeVideoId: "third", title: "AVeryLongTitleWithoutAnySpacesThatHasToBreakSomewhere".repeat(2), publishedAt: "2026-12-21T10:00:00.000Z" }),
];

async function renderOnScreen(worker: SetupWorker, width: number, newVideos: NewVideoDto[]) {
    const videoBackend = createVideoBackend([]);
    worker.use(
        ...videoBackend.handlers,
        ...createNewVideoBackend(newVideos, videoBackend).handlers,
        ...createSubscriptionBackend([]).handlers,
    );
    await page.viewport(width, 900);
    const result = renderWithQueryClient(
        <div className={pageContainerClassName}><MemoryRouter><OverviewPage /></MemoryRouter></div>,
    );
    const list = await screen.findByRole("list", { name: "New videos of tripleS" });
    // The width of the buttons depends on the font, which the first test still loads.
    await document.fonts.ready;
    return { ...result, list };
}

function boxOf(element: Element) {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom) };
}

describe("Overview layout", () => {
    test.for([320, 432, 1920])("fits at %i px, and nothing moves while sorting", async (width, { worker }) => {
        const { user, list } = await renderOnScreen(worker, width, videos);
        function rowBoxes() {
            return within(list).getAllByRole("listitem").map(boxOf);
        }
        function dismissBoxes() {
            return within(list).getAllByRole("button", { name: /^Dismiss / }).map(boxOf);
        }
        const rowsBefore = rowBoxes();
        const dismissBefore = dismissBoxes();

        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);

        await user.click(screen.getByRole("button", { name: "Dismiss SIGNAL" }));
        await user.click(screen.getByRole("button", { name: /^Add 뮤비.* to To-Watch$/ }));
        await waitFor(() => expect(screen.getByText("In To-Watch")).toBeInTheDocument());

        expect(rowBoxes()).toEqual(rowsBefore);
        // "Dismiss" keeps its place, too, so a double click does not hit "Undo", which is right beside it.
        expect(dismissBoxes()).toEqual(dismissBefore);
        const undo = boxOf(screen.getByRole("button", { name: "Undo dismissing SIGNAL" }));
        const dismiss = boxOf(screen.getByRole("button", { name: "Dismiss SIGNAL" }));
        expect(undo.top).toBe(dismiss.top);
        expect(undo.right).toBeLessThan(dismiss.left);
        expect(dismiss.left - undo.right).toBeLessThan(10);
    });

    test.for([320, 432, 1920])("has the decisions about a video in one row at %i px, the subtitles in its info line", async (width, { worker }) => {
        const { list } = await renderOnScreen(worker, width, videos);

        const video = within(within(list).getAllByRole("listitem")[0]);
        const tops = video.getAllByRole("button", { name: /^(Add|Dismiss) / }).map((button) => boxOf(button).top);
        expect(tops).toHaveLength(3);
        expect(new Set(tops).size).toBe(1);

        const subtitles = boxOf(video.getByRole("button", { name: /^No English subtitles found/ }));
        const length = boxOf(video.getByText(/18:01/));
        expect(subtitles.left).toBeLessThan(length.right);
        expect(subtitles.top).toBeLessThan(length.bottom);
        expect(subtitles.bottom).toBeGreaterThan(length.top);
    });

    test("has rows as low as those of an artist's videos on a wide screen", async ({ worker }) => {
        const { list } = await renderOnScreen(worker, 1920, videos.slice(0, 2));
        renderWithQueryClient(
            <MemoryRouter>
                <RowList label="Videos of an artist">
                    <LinkRow to="/" picture={<VideoThumbnail url={null} title="SIGNAL" className="w-20" />} title="SIGNAL" meta={["18:01"]} />
                </RowList>
            </MemoryRouter>,
        );

        function heightOfFirstRow(rows: HTMLElement) {
            return Math.round(within(rows).getAllByRole("listitem")[0].getBoundingClientRect().height);
        }
        // One of them has a line below it.
        expect(Math.abs(heightOfFirstRow(list) - heightOfFirstRow(screen.getByRole("list", { name: "Videos of an artist" })))).toBeLessThanOrEqual(1);
    });
});
