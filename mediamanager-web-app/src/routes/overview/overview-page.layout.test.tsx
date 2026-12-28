// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { createNewVideoBackend, makeNewVideo } from "@/testing/msw/new-videos";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { OverviewPage } from "./overview-page";

const videos = [
    makeNewVideo({ title: "뮤비 찍으랬더니 영화 찍고 온 24인🎬(+비주얼 공격은 덤✨) | tripleS(트리플에스) ‘Andless’ MV Behind DAY 1" }),
    makeNewVideo({ youtubeVideoId: "second", title: "SIGNAL", publishedAt: "2026-12-22T10:00:00.000Z" }),
    makeNewVideo({ youtubeVideoId: "third", title: "AVeryLongTitleWithoutAnySpacesThatHasToBreakSomewhere".repeat(2), publishedAt: "2026-12-21T10:00:00.000Z" }),
];

describe("Overview layout", () => {
    test.for([320, 432, 1920])("fits at %i px, and no row moves while sorting", async (width, { worker }) => {
        const videoBackend = createVideoBackend([]);
        worker.use(...videoBackend.handlers, ...createNewVideoBackend(videos, videoBackend).handlers);
        await page.viewport(width, 900);
        const { user } = renderWithQueryClient(
            <div className={pageContainerClassName}><MemoryRouter><OverviewPage /></MemoryRouter></div>,
        );
        const list = await screen.findByRole("list", { name: "New videos" });
        function rowTops() {
            return within(list).getAllByRole("listitem").map((row) => Math.round(row.getBoundingClientRect().top));
        }
        const topsBefore = rowTops();
        const dismissButton = screen.getByRole("button", { name: "Dismiss SIGNAL" });
        const dismissLeft = dismissButton.getBoundingClientRect().left;

        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);

        await user.click(dismissButton);
        await user.click(screen.getByRole("button", { name: /^Add 뮤비/ }));
        await waitFor(() => expect(screen.getByText("In To-Watch")).toBeInTheDocument());

        expect(rowTops()).toEqual(topsBefore);
        // X keeps its place, so a double click does not hit "Undo".
        expect(screen.getByRole("button", { name: "Dismiss SIGNAL" }).getBoundingClientRect().left).toBe(dismissLeft);
    });
});
