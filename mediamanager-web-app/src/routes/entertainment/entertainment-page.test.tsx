import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import type { KeywordDto } from "@/api/keywords";
import { makeKeyword } from "@/testing/keyword-fixtures";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { createEntertainmentBackend, makeEntertainmentChannel } from "@/testing/msw/entertainment";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { createSubscriptionBackend, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { EntertainmentChannelLayout } from "./entertainment-channel-layout";
import { EntertainmentChannelPage } from "./entertainment-channel-page";
import { EntertainmentPage } from "./entertainment-page";
import { EntertainmentVideoPage } from "./entertainment-video-page";
import { EntertainmentYearPage } from "./entertainment-year-page";

const thisYear = new Date().getFullYear();
const lastYear = thisYear - 1;

const behaind = makeEntertainmentChannel({ rating: 7.6 });
const nileRed = makeEntertainmentChannel({ id: 4, name: "NileRed", url: "https://www.youtube.com/@NileRed/videos" });

let nextId = 1;
/** A watched video of BeHaind without an artist. */
function makeVideo(overrides: Partial<VideoDto>): VideoDto {
    return {
        ...testVideo,
        id: nextId++,
        description: null,
        keywords: [],
        artistId: null,
        artistName: null,
        members: [],
        entertainmentChannelId: 3,
        channelName: "BeHaind",
        status: "watched",
        ...overrides,
    };
}

const videos = [
    makeVideo({ id: 1, title: "Old one", rating: 7, publishedAt: `${lastYear}-05-10` }),
    makeVideo({ id: 2, title: "January one", rating: 8, publishedAt: `${thisYear}-01-10` }),
    makeVideo({ id: 3, title: "February one", rating: 9, publishedAt: `${thisYear}-02-10`, artistId: 1, artistName: "tripleS" }),
    makeVideo({ id: 4, title: "Mediocre one", rating: 4, status: "archived", publishedAt: `${thisYear}-02-11` }),
    makeVideo({ id: 5, title: "Without a date", rating: 10, publishedAt: null }),
    makeVideo({ id: 6, title: "Still open", rating: null, status: "to-watch" }),
];

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderApp(worker: SetupWorker, path = "/entertainment", backendVideos = videos, keywords: KeywordDto[] = []) {
    const backend = createEntertainmentBackend([nileRed, behaind]);
    worker.use(
        ...backend.handlers,
        ...createVideoBackend(backendVideos).handlers,
        ...createKeywordBackend(keywords).handlers,
        artistsHandler([makeArtist({ id: 1 })]),
        ...createSubscriptionBackend([]).handlers,
    );
    const result = renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/entertainment" element={<EntertainmentPage />} />
                <Route path="/entertainment/:channel" element={<EntertainmentChannelLayout />}>
                    <Route index element={<EntertainmentChannelPage />} />
                    <Route path=":year" element={<EntertainmentYearPage />} />
                    <Route path="videos/:videoId" element={<EntertainmentVideoPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
    return { ...result, backend };
}

describe("Entertainment", () => {
    test("shows the average rating of the seen videos on the card, best channel first", async ({ worker }) => {
        renderApp(worker);

        const cards = within(await screen.findByRole("list", { name: "Channels" })).getAllByRole("link");
        expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/entertainment/behaind", "/entertainment/nilered"]);
        expect(within(cards[0]).getByLabelText("Video rating 7.6")).toBeInTheDocument();
        expect(cards[0]).toHaveTextContent("5 videos");
        // Without a rating nothing comes before the count, also no separator.
        expect(cards[1].textContent).toMatch(/NileRed0 videos$/);
    });

    test("searches the channels", async ({ worker }) => {
        const { user } = renderApp(worker);
        await screen.findByRole("link", { name: /NileRed/ });

        await user.type(screen.getByRole("searchbox", { name: "Search channels" }), "nile");
        expect(screen.queryByRole("link", { name: /BeHaind/ })).not.toBeInTheDocument();

        await user.type(screen.getByRole("searchbox", { name: "Search channels" }), "x");
        expect(screen.getByText("No channels match your search and filters")).toBeInTheDocument();
    });

    test("shows the topics of a channel's videos and filters by them", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment", [
            makeVideo({ keywords: ["games"], publishedAt: `${lastYear}-05-10` }),
            makeVideo({ keywords: ["movies", "funny"], publishedAt: `${thisYear}-05-10` }),
            makeVideo({ keywords: ["movies"], publishedAt: `${thisYear}-05-10` }),
            makeVideo({ entertainmentChannelId: 4, keywords: ["science"] }),
        ], [
            makeKeyword({ id: 1, name: "funny", groups: ["artists"], videoCount: 1, highlightCount: 0 }),
            ...["games", "movies", "science", "unused"].map((name, index) => (
                makeKeyword({ id: index + 2, name, groups: ["topics"], videoCount: 1, highlightCount: 0 })
            )),
        ]);

        const behaindCard = await screen.findByRole("link", { name: /BeHaind/ });
        // The most frequent first; "funny" is not a topic.
        expect(within(behaindCard).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["movies 2", "games 1"]);

        await user.click(screen.getByRole("button", { name: "Filters" }));
        expect((await screen.findAllByRole("menuitemradio")).map((item) => item.textContent)).toEqual(["All topics", "movies", "games", "science"]);
        await user.click(screen.getByRole("menuitemradio", { name: "games" }));
        expect(screen.queryByRole("link", { name: /NileRed/ })).not.toBeInTheDocument();

        // Each year names its own topics, so a channel that changes is easy to spot.
        await user.click(screen.getByRole("link", { name: /BeHaind/ }));
        expect(await screen.findByRole("link", { name: `${thisYear} videos (2)` })).toHaveTextContent("movies");
        expect(screen.getByRole("link", { name: `${lastYear} videos (1)` })).toHaveTextContent("games");
        expect(screen.getByRole("link", { name: "games 1" })).toHaveAttribute("href", "/tags/topics/games");
    });

    test("adds a channel, and leads to one that is already saved", async ({ worker }) => {
        const { user } = renderApp(worker);
        await screen.findByRole("list", { name: "Channels" });

        await user.click(screen.getByRole("button", { name: "Add channel" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("YouTube channel URL"), behaind.url);
        await user.click(within(dialog).getByRole("button", { name: "Add channel" }));
        expect(await within(dialog).findByRole("link", { name: "Go to channel" })).toHaveAttribute("href", "/entertainment/3");

        await user.type(within(dialog).getByLabelText("YouTube channel URL"), "2");
        expect(within(dialog).queryByRole("note")).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Add channel" }));
        expect(await screen.findByRole("link", { name: /New channel/ })).toBeInTheDocument();
    });

    test("lists a channel's years with their ratings and those without a date last", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/behaind");

        expect(await screen.findByRole("heading", { level: 1, name: "BeHaind" })).toBeInTheDocument();
        const years = screen.getAllByRole("link", { name: /videos \(\d+\)/ });
        expect(years.map((year) => year.getAttribute("aria-label"))).toEqual([
            `${thisYear} videos (3)`, `${lastYear} videos (1)`, "Unknown year videos (1)",
        ]);

        await user.click(years[2]);
        expect(screen.getByTestId("current-path").textContent).toBe("/entertainment/behaind/unknown");
        expect(screen.getByRole("link", { name: /Without a date/ })).toBeInTheDocument();
    });

    test("shows the name in the URL when a page is opened by the channel's id", async ({ worker }) => {
        renderApp(worker, "/entertainment/3/videos/4");

        expect(await screen.findByRole("heading", { level: 1, name: "Mediocre one" })).toBeInTheDocument();
        expect(screen.getByTestId("current-path").textContent).toBe("/entertainment/behaind/videos/4");
    });

    test("lists the videos of a year, like below an artist", async ({ worker }) => {
        renderApp(worker, `/entertainment/behaind/${thisYear}`);

        const list = await screen.findByRole("list", { name: `BeHaind videos from ${thisYear}` });
        expect(within(list).getAllByRole("link")).toHaveLength(3);
        // Stays below the channel, although the video belongs to an artist, too.
        expect(within(list).getByRole("link", { name: /February one/ })).toHaveAttribute("href", "/entertainment/behaind/videos/3");
    });

    test("shows how often a video of a year was watched again", async ({ worker }) => {
        const rewatched = makeVideo({ id: 7, title: "Seen twice", publishedAt: `${lastYear}-03-10`, rewatches: [{ id: 1, watchedAt: "2026-12-24T12:00:00.000Z" }] });
        renderApp(worker, `/entertainment/behaind/${lastYear}`, [...videos, rewatched]);

        const row = await screen.findByRole("link", { name: /Seen twice/ });
        expect(within(row).getByLabelText("Rewatched once")).toHaveTextContent("1x");
        expect(screen.getAllByLabelText(/^Rewatched/)).toHaveLength(1);
    });

    test("gives a video without an artist a page, and names the artist of one that has one", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/behaind/videos/4");

        expect(await screen.findByRole("heading", { level: 1, name: "Mediocre one" })).toBeInTheDocument();
        expect(screen.queryByText("Artist")).not.toBeInTheDocument();
        expect(await screen.findByText("Topics", { selector: "dt" })).toBeInTheDocument();
        expect(screen.queryByText("Keywords", { selector: "dt" })).not.toBeInTheDocument();
        // The year it was published in leads to its neighbours, like below an artist.
        expect(within(screen.getByRole("navigation")).getByRole("link", { name: String(thisYear) })).toHaveAttribute("href", `/entertainment/behaind/${thisYear}`);
        await user.click(within(screen.getByRole("navigation")).getByRole("link", { name: "BeHaind" }));
        await user.click(await screen.findByRole("link", { name: `${thisYear} videos (3)` }));
        await user.click(await screen.findByRole("link", { name: /February one/ }));

        expect(await screen.findByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
    });

    test("leaves out the description and members of a video that has none", async ({ worker }) => {
        const { unmount } = renderApp(worker, "/entertainment/behaind/videos/4");

        expect(await screen.findByText("Topics", { selector: "dt" })).toBeInTheDocument();
        expect(screen.queryByText("Description", { selector: "dt" })).not.toBeInTheDocument();
        expect(screen.queryByText("Members", { selector: "dt" })).not.toBeInTheDocument();
        unmount();

        renderApp(worker, "/entertainment/behaind/videos/7", [makeVideo({ id: 7, description: "Worth seeing", members: testVideo.members })]);
        expect(await screen.findByText("Description", { selector: "dt" })).toBeInTheDocument();
        expect(screen.getByText("Members", { selector: "dt" })).toBeInTheDocument();
    });

    test("deletes a video from its page", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/behaind/videos/4");

        await user.click(await screen.findByRole("button", { name: "Delete video" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/entertainment/behaind"));
    });

    test("marks a channel as inactive, which the list then shows only on request", async ({ worker }) => {
        const { user, backend } = renderApp(worker, "/entertainment/behaind");

        await user.click(await screen.findByRole("button", { name: "Edit channel" }));
        const dialog = within(await screen.findByRole("dialog", { name: "Edit BeHaind" }));
        // Only the status can be edited, not the link.
        expect(dialog.queryByRole("textbox")).not.toBeInTheDocument();
        await user.click(dialog.getByLabelText("Status"));
        await user.click(await screen.findByRole("option", { name: "Inactive" }));
        await user.click(dialog.getByRole("button", { name: "Save channel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(await screen.findByText("Inactive")).toBeInTheDocument();
        expect(backend.channels.map((channel) => channel.status)).toEqual(["active", "inactive"]);

        await user.click(within(screen.getByRole("navigation")).getByRole("link", { name: "Entertainment" }));
        expect(await screen.findByRole("link", { name: /NileRed/ })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /BeHaind/ })).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemcheckbox", { name: "Only inactive" }));
        expect(screen.getByRole("link", { name: /BeHaind/ })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /NileRed/ })).not.toBeInTheDocument();
    });

    test("shows the rules of a subscribed channel below its videos", async ({ worker }) => {
        renderApp(worker, "/entertainment/behaind");
        // Added last, so it answers before the backend without subscriptions.
        worker.use(...createSubscriptionBackend([
            makeSubscribableChannel({ youtubeChannelId: behaind.youtubeChannelId, name: "BeHaind", artists: [], subscription: makeSubscription() }),
        ]).handlers);

        expect(await screen.findByRole("button", { name: "Edit rules" })).toBeInTheDocument();
        expect(await screen.findByText("No hidden videos")).toBeInTheDocument();
    });

    test("removes a channel", async ({ worker }) => {
        const { user, backend } = renderApp(worker, "/entertainment/behaind");

        await user.click(await screen.findByRole("button", { name: "Delete channel" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete channel" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/entertainment"));
        expect(backend.channels).toEqual([nileRed]);
    });

    test("says so when a channel, year or video does not exist", async ({ worker }) => {
        const { unmount } = renderApp(worker, "/entertainment/99");
        expect(await screen.findByText("Channel not found")).toBeInTheDocument();
        unmount();

        const second = renderApp(worker, "/entertainment/behaind/2001");
        expect(await screen.findByText("No seen videos from 2001")).toBeInTheDocument();
        second.unmount();

        renderApp(worker, "/entertainment/behaind/videos/99");
        expect(await screen.findByText("Video not found")).toBeInTheDocument();
    });
});
