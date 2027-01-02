import { screen, waitFor, within } from "@testing-library/react";
import { subDays, subHours } from "date-fns";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect } from "vitest";
import type { NewVideoDto } from "@/api/new-videos";
import { queryKeys } from "@/hooks/query-keys";
import { http } from "@/testing/msw/http";
import { createNewVideoBackend, makeNewVideo } from "@/testing/msw/new-videos";
import { createVideoBackend } from "@/testing/msw/videos";
import { createSubscriptionBackend, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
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
    artists: [{ id: 2, name: "NMIXX" }],
});

function CurrentSearch() {
    return <output aria-label="URL">{useLocation().search}</output>;
}

function renderPage(worker: SetupWorker, newVideos: NewVideoDto[], url = "/") {
    const videoBackend = createVideoBackend([]);
    const newVideoBackend = createNewVideoBackend(newVideos, videoBackend);
    const subscriptionBackend = createSubscriptionBackend(
        [makeSubscribableChannel({ subscription: makeSubscription() })],
        { titles: ["Born to act? | SIGNAL 1", "Gifts | SIGNAL 2", "Nien | SecretBase"] },
    );
    worker.use(...videoBackend.handlers, ...newVideoBackend.handlers, ...subscriptionBackend.handlers);
    const result = renderWithQueryClient(
        <MemoryRouter initialEntries={[url]}>
            <OverviewPage />
            <CurrentSearch />
        </MemoryRouter>,
    );
    return { ...result, videoBackend, newVideoBackend };
}

async function findRows() {
    return screen.findAllByRole("listitem");
}

/** The artists with their number of open videos beside the name, e.g. "tripleS2 videos". */
function groups() {
    return screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.parentElement?.textContent);
}

/** Waits until the list is loaded again, which then no longer has a decided video. */
async function waitForReload(queryClient: ReturnType<typeof renderPage>["queryClient"], remaining: number) {
    await waitFor(() => expect(queryClient.getQueryData<NewVideoDto[]>(queryKeys.newVideos)).toHaveLength(remaining));
}

describe("Overview", () => {
    test("leads to the subscriptions", async ({ worker }) => {
        renderPage(worker, [taipei]);
        expect(await screen.findByRole("link", { name: "Subscriptions" })).toHaveAttribute("href", "/subscriptions");
    });

    test("leads to the channels while none is subscribed", async ({ worker }) => {
        renderPage(worker, []);
        // Added last, so it answers before the backend.
        worker.use(...createSubscriptionBackend([makeSubscribableChannel()]).handlers);

        expect(await screen.findByText("No subscriptions yet")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Choose channels" })).toHaveAttribute("href", "/subscriptions");
    });

    test("lists the new videos with their length and channel, which leads to its rules", async ({ worker }) => {
        renderPage(worker, [taipei, signal]);

        const [first, second] = await findRows();
        expect(groups()).toEqual(["tripleS2 videos"]);
        expect(first).toHaveTextContent("In Taipei Behind");
        expect(first).toHaveTextContent("18:01");
        expect(second).toHaveTextContent("SIGNAL 261222");
        // The only link: this page only sorts, watching starts on the Videos page.
        const link = within(first).getByRole("link");
        expect(link).toHaveTextContent("tripleS official");
        expect(link).toHaveAttribute("href", "/artists/triples/channels/triples-official");
    });

    test("shows in green how long ago a video of today was published, and in red an old one", async ({ worker }) => {
        renderPage(worker, [
            makeNewVideo({ publishedAt: subHours(new Date(), 3).toISOString() }),
            makeNewVideo({ youtubeVideoId: "old", publishedAt: subDays(new Date(), 12).toISOString() }),
        ]);

        expect(await screen.findByText("3 hours ago")).toHaveClass("text-rating-10");
        expect(screen.getByText("12 days ago")).toHaveClass("text-rating-1");
    });

    test("leads from each heading to the artist", async ({ worker }) => {
        renderPage(worker, [
            taipei,
            makeNewVideo({ youtubeVideoId: "both", channelName: "Moon", artists: [{ id: 1, name: "tripleS" }, { id: 3, name: "ARTMS" }] }),
            makeNewVideo({ youtubeVideoId: "show", channelName: "BeHaind", artists: [] }),
        ]);

        await findRows();
        expect(groups()).toEqual(["ARTMS, tripleS1 video", "tripleS1 video", "Entertainment1 video"]);
        const paths = screen.getAllByRole("heading", { level: 3 })
            .map((heading) => within(heading).getAllByRole("link").map((link) => link.getAttribute("href")));
        expect(paths).toEqual([["/artists/artms", "/artists/triples"], ["/artists/triples"], ["/entertainment"]]);
    });

    test("puts a video into To-Watch with one click; its row stays in place", async ({ worker }) => {
        const { user, videoBackend, queryClient } = renderPage(worker, [taipei, nmixx, signal]);

        await user.click(await screen.findByRole("button", { name: "Add Holiday Wish | PICK NMIXX to To-Watch" }));

        await waitForReload(queryClient, 2);
        expect(videoBackend.videos.map((video) => [video.url, video.status])).toEqual([[nmixx.url, "to-watch"]]);
        const rows = await findRows();
        expect(rows).toHaveLength(3);
        expect(rows[0]).toHaveTextContent("In To-Watch");
        for (const name of [/to To-Watch$/, /to Watching$/, /^Dismiss/]) {
            expect(within(rows[0]).getByRole("button", { name })).toBeDisabled();
        }
        expect(groups()).toEqual(["NMIXX0 videos", "tripleS2 videos"]);
        expect(screen.getByRole("heading", { level: 2, name: "New videos 2" })).toBeInTheDocument();
    });

    test("puts a video into Watching with one click", async ({ worker }) => {
        const { user, videoBackend } = renderPage(worker, [taipei]);

        await user.click(await screen.findByRole("button", { name: "Add In Taipei Behind to Watching" }));

        expect(await screen.findByText("In Watching")).toBeInTheDocument();
        expect(videoBackend.videos.map((video) => video.status)).toEqual(["watching"]);
    });

    test("groups the videos by artist, each with the number of open ones", async ({ worker }) => {
        const fanVideo = makeNewVideo({ youtubeVideoId: "fan12345678", title: "Fan subs", channelName: "Cosmos", youtubeChannelId: "UCfan" });
        const { user } = renderPage(worker, [taipei, nmixx, fanVideo]);

        const triples = within(await screen.findByRole("list", { name: "New videos of tripleS" }));
        expect(triples.getAllByRole("listitem")).toHaveLength(2);
        expect(groups()).toEqual(["NMIXX1 video", "tripleS2 videos"]);
        expect(screen.getByRole("heading", { level: 2, name: "New videos 3" })).toBeInTheDocument();

        await user.click(triples.getByRole("button", { name: "Dismiss Fan subs" }));

        expect(await screen.findByRole("heading", { level: 2, name: "New videos 2" })).toBeInTheDocument();
        expect(groups()).toEqual(["NMIXX1 video", "tripleS1 video"]);
        expect(triples.getAllByRole("listitem")).toHaveLength(2);
    });

    test("shows the subtitles before the length, and looks for them again", async ({ worker }) => {
        const { user } = renderPage(worker, [
            makeNewVideo({ youtubeVideoId: "a", englishSubtitles: true }),
            makeNewVideo({ youtubeVideoId: "b", englishSubtitles: false, refreshRemainingMs: 120_000 }),
            makeNewVideo({ youtubeVideoId: "c", englishSubtitles: null, subtitleCheckFailed: true }),
            makeNewVideo({ youtubeVideoId: "d", englishSubtitles: null, subtitlesNeeded: false }),
        ]);

        const [available, missing, failed, notNeeded] = await findRows();
        expect(within(available).getByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
        expect(within(missing).getByRole("button", { name: /^No English subtitles found\. .* available in 0/ })).toBeDisabled();
        // Nothing to decide about, so nothing is shown.
        expect(within(notNeeded).queryByRole("button", { name: /subtitles/ })).not.toBeInTheDocument();

        await user.click(within(failed).getByRole("button", { name: "Subtitle check unavailable. Refresh subtitles" }));

        expect(await within(failed).findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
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
        const rows = await findRows();
        expect(rows).toHaveLength(2);
        expect(groups()).toEqual(["tripleS2 videos"]);
        // "Undo" had the focus; it stays in the row instead of going back to the top of the page.
        expect(rows[0].contains(document.activeElement)).toBe(true);
    });

    describe("Hide series…", () => {
        const episode = makeNewVideo({ youtubeVideoId: "episode1234", title: "Born to act? | SIGNAL" });

        async function openDialog(user: ReturnType<typeof renderPage>["user"]) {
            await user.click(await screen.findByRole("button", { name: "Dismiss Born to act? | SIGNAL" }));
            await user.click(await screen.findByRole("button", { name: "Hide series of Born to act? | SIGNAL" }));
            return within(await screen.findByRole("dialog", { name: "Hide series" }));
        }

        test("is offered only for a dismissed video", async ({ worker }) => {
            const { user } = renderPage(worker, [episode, taipei]);
            await user.click(await screen.findByRole("button", { name: "Add Born to act? | SIGNAL to To-Watch" }));

            expect(await screen.findByText("In To-Watch")).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /^Hide series/ })).not.toBeInTheDocument();
        });

        test("hides the suggested series and says how many videos that are", async ({ worker }) => {
            const nextEpisode = makeNewVideo({ youtubeVideoId: "next1234567", title: "Gifts | SIGNAL" });
            const { user, newVideoBackend } = renderPage(worker, [episode, nextEpisode, taipei]);
            const dialog = await openDialog(user);

            await waitFor(() => expect(dialog.getByRole("textbox", { name: /Text in the title/ })).toHaveValue("SIGNAL"));
            expect(await dialog.findByText("Matches 2 of 3 videos")).toBeInTheDocument();
            await user.click(dialog.getByRole("button", { name: "Hide series" }));

            expect(await screen.findByText("Series hidden")).toBeInTheDocument();
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            expect(newVideoBackend.hiddenSeries).toEqual(["SIGNAL"]);
            await waitFor(() => expect(screen.queryByText("Gifts | SIGNAL")).not.toBeInTheDocument());
            expect(screen.getByText("In Taipei Behind")).toBeInTheDocument();
            // It is among the hidden videos of the channel now, whose page also has the rule.
            expect(screen.queryByRole("button", { name: /^Undo/ })).not.toBeInTheDocument();
            const row = screen.getByText("Series hidden").closest("li")!;
            expect(within(row).getAllByRole("link", { name: "tripleS official" })[0])
                .toHaveAttribute("href", "/artists/triples/channels/triples-official");
            expect(row.contains(document.activeElement)).toBe(true);
        });

        test("takes another part of the title or a typed text", async ({ worker }) => {
            const { user, newVideoBackend } = renderPage(worker, [episode]);
            const dialog = await openDialog(user);
            const text = dialog.getByRole("textbox", { name: /Text in the title/ });

            await user.click(await dialog.findByRole("button", { name: "Born to act?" }));
            expect(text).toHaveValue("Born to act?");
            expect(dialog.getByRole("button", { name: "Born to act?" })).toHaveAttribute("aria-pressed", "true");
            expect(await dialog.findByText("Matches 1 of 3 videos")).toBeInTheDocument();

            await user.clear(text);
            expect(dialog.getByRole("button", { name: "Hide series" })).toBeDisabled();
            await user.type(text, "secret{Enter}");

            await waitFor(() => expect(newVideoBackend.hiddenSeries).toEqual(["secret"]));
        });

        test("shows an error and keeps the dialog open when saving fails", async ({ worker }) => {
            const { user } = renderPage(worker, [episode]);
            worker.use(http.put("/new-videos/{youtubeVideoId}/hidden-series", ({ response }) => response(503).json({ error: "The database is unavailable." })));
            const dialog = await openDialog(user);
            await waitFor(() => expect(dialog.getByRole("button", { name: "Hide series" })).toBeEnabled());

            await user.click(dialog.getByRole("button", { name: "Hide series" }));

            expect(await dialog.findByRole("alert")).toHaveTextContent("The database is unavailable.");
        });
    });

    test("shows an error in the row when adding fails and lets the user try again", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei]);
        worker.use(http.post("/videos", ({ response }) => response(503).json({ error: "The database is unavailable." })));

        await user.click(await screen.findByRole("button", { name: "Add In Taipei Behind to To-Watch" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
        expect(screen.getByRole("button", { name: "Add In Taipei Behind to To-Watch" })).toBeEnabled();
    });

    test("says that a video was saved in the meantime", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei]);
        worker.use(http.post("/videos", ({ response }) => response(409).json({ error: "This video has already been added.", videoId: 7 })));

        await user.click(await screen.findByRole("button", { name: "Add In Taipei Behind to To-Watch" }));

        expect(await screen.findByText("Already saved")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    test("filters by channel and keeps the filter in the URL", async ({ worker }) => {
        const { user } = renderPage(worker, [taipei, nmixx]);

        await user.click(await screen.findByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "NMIXX" }));

        await waitFor(async () => expect(await findRows()).toHaveLength(1));
        expect((await findRows())[0]).toHaveTextContent("PICK NMIXX");
        expect(groups()).toEqual(["NMIXX1 video"]);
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
        worker.use(...createSubscriptionBackend([]).handlers, http.get("/new-videos", () => delay("infinite")));
        renderWithQueryClient(<MemoryRouter><OverviewPage /></MemoryRouter>);

        expect(await screen.findByRole("status", { name: "Loading new videos" })).toBeInTheDocument();
    });
});
