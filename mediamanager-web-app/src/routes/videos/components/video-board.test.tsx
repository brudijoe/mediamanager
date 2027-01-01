import { screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { KeywordDto } from "@/api/keywords";
import type { VideoDto } from "@/types/types";
import { queryKeys } from "@/hooks/query-keys";
import { makeKeyword, testKeywords } from "@/testing/keyword-fixtures";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { createEntertainmentBackend } from "@/testing/msw/entertainment";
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
    artists: [{ id: 1, name: "tripleS" }],
    artistChannelId: null,
    entertainmentChannelId: null,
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
    framesBlocked: false,
    isSeen: false,
    watchedAt: null,
    lastWatchedAt: null,
    rewatches: [],
    groupVideoIds: [],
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
            { ...video, id: 5, status: "archived" },
        ]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const watching = await screen.findByRole("region", { name: "Watching 1" });
        const toWatch = screen.getByRole("region", { name: "To-Watch 2" });
        expect(within(watching).getByTestId("video-card-1")).toBeInTheDocument();
        expect(within(toWatch).getByTestId("video-card-2")).toBeInTheDocument();
        expect(within(toWatch).getByTestId("video-card-3")).toBeInTheDocument();
        // Watched videos live on the artist page.
        expect(screen.queryByTestId("video-card-4")).not.toBeInTheDocument();
        expect(screen.queryByTestId("video-card-5")).not.toBeInTheDocument();
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    test.for([
        { status: "watching", region: "Watching 4" },
        { status: "to-watch", region: "To-Watch 4" },
    ] as const)("puts the $status videos into one card per artist, with the unknown ones last", async ({ status, region: name }, { worker }) => {
        // With a duration, so no card starts a refresh on its own.
        const openVideo: VideoDto = { ...video, status, durationSeconds: 600 };
        startBackend(worker, [
            { ...openVideo, id: 1, title: "Pasted link", artists: [] },
            { ...openVideo, id: 2, title: "First part", channelName: "Cosmos" },
            { ...openVideo, id: 3, title: "Show", artists: [], entertainmentChannelId: 3 },
            { ...openVideo, id: 4, title: "Second part" },
        ]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const region = within(await screen.findByRole("region", { name }));
        expect(region.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
            .toEqual(["tripleS", "Entertainment", "Unknown artist"]);
        expect(region.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent))
            .toEqual(["First part", "Second part", "Show", "Pasted link"]);
        expect(region.getByText("2 videos")).toBeInTheDocument();
        expect(region.getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        expect(region.queryByRole("link", { name: "Unknown artist" })).not.toBeInTheDocument();
        // The video itself still names its channel.
        expect(within(region.getByTestId("video-card-2")).getByText("Cosmos")).toBeInTheDocument();
    });

    test("shows loading cards while videos are pending", async ({ worker }) => {
        worker.use(http.get("/videos", () => delay("infinite")));

        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const loading = await screen.findByRole("status", { name: "Loading videos" });
        expect(loading.querySelectorAll('[data-slot="card"]')).toHaveLength(3);
    });

    test("shows one empty state when no video is open", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watched" }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: /Watching/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: /To-Watch/ })).not.toBeInTheDocument();
    });

    test("shows an empty state in the column that has no videos", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch" }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const watching = await screen.findByRole("region", { name: "Watching 0" });
        expect(within(watching).getByText("Not watching anything")).toBeInTheDocument();
    });

    test("shows an empty state when nothing is left to watch", async ({ worker }) => {
        // With a duration: otherwise the card refreshes on its own, and that request
        // could reach the next test's backend after this test has ended.
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 0" });
        expect(within(toWatch).getByText("No videos to watch yet")).toBeInTheDocument();
    });

    test("puts status, subtitles and delete of a video to watch on its thumbnail, like on the Watching card", async ({ worker }) => {
        // With a duration, so the board does not start a refresh on its own.
        startBackend(worker, [{ ...video, status: "to-watch", durationSeconds: 600 }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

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
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 1" });
        await user.click(within(toWatch).getByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        // The fake backend finds English subtitles; the reloaded list shows them.
        expect(await within(toWatch).findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test("shows the subtitle status of a video to watch without a thumbnail left of delete", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch", thumbnailUrl: null, englishSubtitles: true }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const card = await screen.findByTestId("video-card-1");
        const subtitles = within(card).getByRole("img", { name: "English subtitles available" });
        const deleteButton = within(card).getByRole("button", { name: /Delete/ });
        expect(subtitles.compareDocumentPosition(deleteButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("keeps status and delete of a video to watch without a thumbnail below its title", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "to-watch", thumbnailUrl: null }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const card = await screen.findByTestId("video-card-1");
        expect(within(card).queryByTestId("video-card-thumbnail")).not.toBeInTheDocument();
        const title = within(card).getByRole("heading", { name: "First video" });
        const status = within(card).getByRole("combobox", { name: "Change status" });
        expect(title.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(within(card).getByRole("button", { name: /Delete/ })).toBeInTheDocument();
    });

    test("offers Add video below the last video to watch", async ({ worker }) => {
        startBackend(worker, [{ ...video, id: 2 }, { ...video, id: 3 }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 2" });
        const addButton = within(toWatch).getByRole("button", { name: "Add video" });
        const lastCard = within(toWatch).getByTestId("video-card-3");
        expect(lastCard.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("offers Add video below the empty To-Watch column", async ({ worker }) => {
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        const toWatch = await screen.findByRole("region", { name: "To-Watch 0" });
        const emptyState = within(toWatch).getByText("No videos to watch yet");
        const addButton = within(toWatch).getByRole("button", { name: "Add video" });
        expect(emptyState.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        // Only one place to add, so the page needs no toolbar row.
        expect(screen.getAllByRole("button", { name: "Add video" })).toHaveLength(1);
    });

    test("offers Add video in the empty state when no video is open", async ({ worker }) => {
        startBackend(worker, []);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Add video" }));

        expect(await screen.findByRole("dialog", { name: "Add a YouTube video" })).toBeInTheDocument();
    });

    test("shows a video to watch as a compact row and deletes it only after confirmation", async ({ worker }) => {
        const backend = startBackend(worker, [video]);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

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

    test.for(["watching", "to-watch"] as const)("keeps the dialog open while a %s video is being deleted", async (status, { worker }) => {
        // With a duration: a watching video without one refreshes itself.
        startBackend(worker, [{ ...video, status, durationSeconds: 600 }]);
        let requestArrived = false;
        worker.use(http.delete("/videos/{id}", async () => {
            requestArrived = true;
            await delay("infinite");
        }));
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Delete video" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));

        expect(await within(screen.getByRole("dialog")).findByRole("button", { name: "Deleting…" })).toBeDisabled();
        // Else the request could arrive in the next test and delete there.
        await waitFor(() => expect(requestArrived).toBe(true));
    });

    test.for(["watching", "to-watch"] as const)("shows in the dialog why a %s video could not be deleted", async (status, { worker }) => {
        startBackend(worker, [{ ...video, status, durationSeconds: 600 }]);
        worker.use(http.delete("/videos/{id}", ({ response }) =>
            response.untyped(HttpResponse.json({ error: "The database is unavailable." }, { status: 503 }))));
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Delete video" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));

        expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("The database is unavailable.");
    });

    test("moves a video to Watching when its status changes", async ({ worker }) => {
        // With a duration: a watching video without one refreshes itself, and that late
        // request would reach the fake backend of the next test.
        startBackend(worker, [{ ...video, durationSeconds: 600 }]);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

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
        renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>, queryClient);

        expect(screen.getByRole("button", { name: /available in 04:00/ })).toBeDisabled();
    });

    test("rechecks metadata for an individual video being watched", async ({ worker }) => {
        // With a duration, so the card does not start a refresh on its own.
        startBackend(worker, [{ ...video, status: "watching", durationSeconds: 600 }]);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByRole("button", { name: "Subtitle status not checked yet. Refresh subtitles" }));

        // The fake backend finds English subtitles; the reloaded list shows them.
        expect(await screen.findByRole("img", { name: "English subtitles available" })).toBeInTheDocument();
    });

    test("archives a video without an artist only after confirmation", async ({ worker }) => {
        const unassigned = { ...video, status: "watching" as const, durationSeconds: 600, artistId: null, artistName: null, members: [] };
        const backend = startBackend(worker, [unassigned]);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Archived" }));
        await user.click(within(await screen.findByRole("dialog", { name: "Archive this video?" })).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.videos[0].status).toBe("watching");
        expect(screen.getByLabelText("Change status")).toHaveTextContent("Watching");

        await user.click(screen.getByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Archived" }));
        const dialog = await screen.findByRole("dialog", { name: "Archive this video?" });
        await user.click(within(dialog).getByRole("radio", { name: "6" }));
        await user.click(within(dialog).getByRole("button", { name: "Archive video" }));

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        // A mediocre video counts in its channel's average, too.
        expect(backend.videos[0]).toMatchObject({ status: "archived", artistId: null, rating: 6 });
    });

    test("asks for no artist when a video of an Entertainment channel is watched", async ({ worker }) => {
        const show = { ...video, publishedAt: "2026-12-01", durationSeconds: 600, artistId: null, artistName: null, members: [], entertainmentChannelId: 3 };
        const backend = startBackend(worker, [show]);
        const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

        await user.click(await screen.findByLabelText("Change status"));
        await user.click(await screen.findByRole("option", { name: "Watched" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Recognized as Entertainment")).toBeInTheDocument();
        expect(within(dialog).queryByRole("radiogroup", { name: "Belongs to" })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Save video" }));

        expect(await screen.findByText("No videos yet")).toBeInTheDocument();
        expect(backend.videos[0]).toMatchObject({ status: "watched", artistId: null });
    });

    describe("the keywords of an Entertainment video", () => {
        const show = { ...video, publishedAt: "2026-12-01", durationSeconds: 600, artistId: null, artistName: null, members: [], entertainmentChannelId: 3 };
        const keywords: KeywordDto[] = [
            makeKeyword({ id: 1, name: "cute" }),
            makeKeyword({ id: 2, name: "movies", groups: ["topics"] }),
        ];

        async function openDetails(worker: SetupWorker, openVideo: VideoDto) {
            const backend = startBackend(worker, [openVideo]);
            worker.use(...createKeywordBackend(keywords).handlers);
            const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);
            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            const dialog = within(await screen.findByRole("dialog"));
            const topics = within(await dialog.findByRole("group", { name: "Topics" }));
            await user.click(await topics.findByRole("button", { name: "movies" }));
            return { backend, user, dialog, topics };
        }

        test("are its topics only", async ({ worker }) => {
            const { backend, user, dialog, topics } = await openDetails(worker, show);

            expect(topics.getByRole("button", { name: "movies" })).toBePressed();
            expect(dialog.queryByRole("group", { name: "Keywords" })).not.toBeInTheDocument();
            await user.click(dialog.getByRole("button", { name: "Save video" }));
            expect(await screen.findByText("No videos yet")).toBeInTheDocument();
            expect(backend.videos[0].keywords).toEqual(["movies"]);
        });

        test("are topics and those about people with an artist", async ({ worker }) => {
            const { backend, user, dialog } = await openDetails(worker, { ...show, artistId: 1, artistName: "tripleS" });

            const people = within(dialog.getByRole("group", { name: "Keywords" }));
            expect(people.queryByRole("button", { name: "movies" })).not.toBeInTheDocument();
            await user.click(people.getByRole("button", { name: "cute" }));
            await user.click(dialog.getByRole("button", { name: "Save video" }));
            expect(await screen.findByText("No videos yet")).toBeInTheDocument();
            expect(backend.videos[0].keywords).toEqual(["movies", "cute"]);
        });

        test("keep one from before, so it can be removed", async ({ worker }) => {
            const { user, dialog } = await openDetails(worker, { ...show, keywords: ["cute"] });

            await user.click(within(dialog.getByRole("group", { name: "Keywords" })).getByRole("button", { name: "cute" }));
            expect(dialog.queryByRole("group", { name: "Keywords" })).not.toBeInTheDocument();
        });
    });

    describe("a watched video of a channel that is not in Entertainment yet", () => {
        const newShow = {
            ...video,
            publishedAt: "2026-12-01",
            durationSeconds: 600,
            channelName: "Workman",
            channelId: "UCworkman",
            artistId: null,
            artistName: null,
            members: [],
        };

        test("needs an artist, or goes to Entertainment together with its channel", async ({ worker }) => {
            const backend = startBackend(worker, [newShow]);
            const entertainment = createEntertainmentBackend([]);
            worker.use(...entertainment.handlers);
            const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByRole("radio", { name: "Artists" })).toBeChecked();
            // Locked until the artists are loaded.
            await waitFor(() => expect(within(dialog).getByRole("button", { name: "Save video" })).toBeEnabled());
            await user.click(within(dialog).getByRole("button", { name: "Save video" }));
            expect(within(dialog).getByText("Choose an artist.")).toBeInTheDocument();

            await user.click(within(dialog).getByRole("radio", { name: "Entertainment" }));
            expect(within(dialog).queryByText("Choose an artist.")).not.toBeInTheDocument();
            expect(within(dialog).getByText("The channel will be added to Entertainment")).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "Save video" }));

            expect(await screen.findByText("No videos yet")).toBeInTheDocument();
            expect(entertainment.channels.map((channel) => channel.url)).toEqual(["https://www.youtube.com/channel/UCworkman"]);
            expect(backend.videos[0]).toMatchObject({ status: "watched", artistId: null });
        });

        test("is saved when the channel was added in the meantime", async ({ worker }) => {
            const backend = startBackend(worker, [newShow]);
            worker.use(http.post("/entertainment-channels", ({ response }) =>
                response(409).json({ error: "This YouTube channel has already been added.", channelId: 3 })));
            const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            await user.click(await screen.findByRole("radio", { name: "Entertainment" }));
            await user.click(screen.getByRole("button", { name: "Save video" }));

            expect(await screen.findByText("No videos yet")).toBeInTheDocument();
            expect(backend.videos[0].status).toBe("watched");
        });

        test("stays open with the error when YouTube does not return the channel", async ({ worker }) => {
            const backend = startBackend(worker, [newShow]);
            worker.use(http.post("/entertainment-channels", ({ response }) =>
                response(502).json({ error: "YouTube did not return this channel." })));
            const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            await user.click(await screen.findByRole("radio", { name: "Entertainment" }));
            await user.click(screen.getByRole("button", { name: "Save video" }));

            expect(await screen.findByRole("alert")).toHaveTextContent("YouTube did not return this channel.");
            expect(backend.videos[0].status).toBe("to-watch");
        });
    });

    test.for(["to-watch", "watching"] as const)(
        "moves a %s video to watched after collecting its description, rating, and artist",
        async (status, { worker }) => {
            const backend = startBackend(worker, [{ ...video, status, durationSeconds: 600 }]);
            const { user } = renderWithQueryClient(<MemoryRouter><VideoBoard /></MemoryRouter>);

            await user.click(await screen.findByLabelText("Change status"));
            await user.click(await screen.findByRole("option", { name: "Watched" }));
            // The status was picked on the card already, so the dialog does not ask for it again.
            const dialog = await screen.findByRole("dialog", { name: "Complete watched video details" });
            expect(within(dialog).queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
            await pickDate(user, "Published on", "2025-12-01");
            // The description starts as the YouTube title; this one is typed by hand.
            await user.clear(screen.getByRole("textbox", { name: "Description" }));
            await user.type(screen.getByRole("textbox", { name: "Description" }), "Funny moment");
            await user.click(screen.getByRole("radio", { name: "8" }));
            await user.click(screen.getByRole("button", { name: "Save video" }));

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
