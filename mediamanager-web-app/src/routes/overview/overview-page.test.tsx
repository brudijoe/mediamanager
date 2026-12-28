import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect } from "vitest";
import type { NewVideoDto } from "@/api/new-videos";
import { queryKeys } from "@/hooks/query-keys";
import { http } from "@/testing/msw/http";
import { createNewVideoBackend, makeNewVideo } from "@/testing/msw/new-videos";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { OverviewPage } from "./overview-page";

const taipei = makeNewVideo();
const signal = makeNewVideo({ youtubeVideoId: "HRJ5r0G9OUA", title: "SIGNAL 261222", publishedAt: "2026-12-22T10:00:01.000Z", durationSeconds: 1747 });
const nmixx = makeNewVideo({
    youtubeVideoId: "nmixx123456",
    title: "Holiday Wish | PICK NMIXX",
    publishedAt: "2026-12-25T09:00:00.000Z",
    youtubeChannelId: "UCnmixx",
    channelName: "NMIXX",
});

function CurrentSearch() {
    return <output aria-label="URL">{useLocation().search}</output>;
}

function renderPage(worker: SetupWorker, newVideos: NewVideoDto[], url = "/") {
    const videoBackend = createVideoBackend([]);
    const newVideoBackend = createNewVideoBackend(newVideos, videoBackend);
    worker.use(...videoBackend.handlers, ...newVideoBackend.handlers);
    const result = renderWithQueryClient(
        <MemoryRouter initialEntries={[url]}>
            <OverviewPage />
            <CurrentSearch />
        </MemoryRouter>,
    );
    return { ...result, videoBackend, newVideoBackend };
}

async function findRows() {
    return within(await screen.findByRole("list", { name: "New videos" })).getAllByRole("listitem");
}

function heading() {
    return screen.getByRole("heading", { level: 2 });
}

/** Waits until the list is loaded again, which then no longer has a decided video. */
async function waitForReload(queryClient: ReturnType<typeof renderPage>["queryClient"], remaining: number) {
    await waitFor(() => expect(queryClient.getQueryData<NewVideoDto[]>(queryKeys.newVideos)).toHaveLength(remaining));
}

describe("Overview", () => {
    test("lists the new videos with their length and channel; the title opens YouTube", async ({ worker }) => {
        renderPage(worker, [taipei, signal]);

        const [first, second] = await findRows();
        expect(heading()).toHaveTextContent("New videos 2");
        expect(first).toHaveTextContent("In Taipei Behind");
        expect(first).toHaveTextContent("18:01");
        expect(first).toHaveTextContent("tripleS official");
        expect(second).toHaveTextContent("SIGNAL 261222");
        expect(within(first).getByRole("link")).toHaveAttribute("href", taipei.url);
        expect(within(first).getByRole("link")).toHaveAttribute("target", "_blank");
    });

    test("puts a video into To-Watch with one click; its row stays in place", async ({ worker }) => {
        const { user, videoBackend, queryClient } = renderPage(worker, [taipei, nmixx, signal]);

        await user.click(await screen.findByRole("button", { name: "Add Holiday Wish | PICK NMIXX to To-Watch" }));

        await waitForReload(queryClient, 2);
        expect(videoBackend.videos.map((video) => [video.url, video.status])).toEqual([[nmixx.url, "to-watch"]]);
        const rows = await findRows();
        expect(rows).toHaveLength(3);
        expect(rows[1]).toHaveTextContent("In To-Watch");
        for (const button of within(rows[1]).getAllByRole("button")) {
            expect(button).toBeDisabled();
        }
        expect(heading()).toHaveTextContent("New videos 2");
    });

    test("dismisses a video and brings it back with undo", async ({ worker }) => {
        const { user, newVideoBackend, queryClient } = renderPage(worker, [taipei, signal]);

        await user.click(await screen.findByRole("button", { name: "Dismiss In Taipei Behind" }));

        await waitForReload(queryClient, 1);
        expect([...newVideoBackend.dismissedIds]).toEqual([taipei.youtubeVideoId]);
        expect((await findRows())[0]).toHaveTextContent("Dismissed");
        // In its place, so a double click does not hit "Undo".
        expect(screen.getByRole("button", { name: "Dismiss In Taipei Behind" })).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "Undo dismissing In Taipei Behind" }));

        await waitFor(() => expect(screen.getByRole("button", { name: "Dismiss In Taipei Behind" })).toBeEnabled());
        expect(newVideoBackend.dismissedIds.size).toBe(0);
        expect(await findRows()).toHaveLength(2);
        expect(heading()).toHaveTextContent("New videos 2");
    });

    test("shows an error in the row when adding fails and lets the user try again", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei]);
        worker.use(http.post("/videos", ({ response }) => response(503).json({ error: "The database is unavailable." })));

        await user.click(await screen.findByRole("button", { name: "Add In Taipei Behind to To-Watch" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
        expect(screen.getByRole("button", { name: "Add In Taipei Behind to To-Watch" })).toBeEnabled();
    });

    test("counts a video that was saved in the meantime as added", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei]);
        worker.use(http.post("/videos", ({ response }) => response(409).json({ error: "This video has already been added.", videoId: 7 })));

        await user.click(await screen.findByRole("button", { name: "Add In Taipei Behind to To-Watch" }));

        expect(await screen.findByText("In To-Watch")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    test("filters by channel and keeps the filter in the URL", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei, nmixx]);

        await user.click(await screen.findByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "NMIXX" }));

        await waitFor(async () => expect(await findRows()).toHaveLength(1));
        expect((await findRows())[0]).toHaveTextContent("PICK NMIXX");
        expect(heading()).toHaveTextContent("New videos 1");
        expect(screen.getByRole("status", { name: "URL" }).textContent).toBe("?channel=UCnmixx");
    });

    test("needs no filter for one channel and ignores one from an old link", async ({ worker }) => {
        renderPage(worker, [taipei], "/?channel=UCgone");

        expect(await findRows()).toHaveLength(1);
        expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument();
    });

    test("says when nothing is new", async ({ worker }) => {
        renderPage(worker, []);

        expect(await screen.findByText("No new videos")).toBeInTheDocument();
    });

    test("shows a placeholder while loading", async ({ worker }) => {
        worker.use(http.get("/new-videos", () => delay("infinite")));
        renderWithQueryClient(<MemoryRouter><OverviewPage /></MemoryRouter>);

        expect(await screen.findByRole("status", { name: "Loading new videos" })).toBeInTheDocument();
    });
});
