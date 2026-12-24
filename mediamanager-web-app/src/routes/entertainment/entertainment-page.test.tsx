import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { createEntertainmentBackend, makeEntertainmentChannel } from "@/testing/msw/entertainment";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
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

const behaind = makeEntertainmentChannel();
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
    makeVideo({ id: 1, title: "Old one", rating: 7, watchedAt: `${lastYear}-05-10T12:00:00.000Z` }),
    makeVideo({ id: 2, title: "January one", rating: 8, watchedAt: `${thisYear}-01-10T12:00:00.000Z` }),
    makeVideo({ id: 3, title: "February one", rating: 9, watchedAt: `${thisYear}-02-10T12:00:00.000Z`, artistId: 1, artistName: "tripleS" }),
    makeVideo({ id: 4, title: "Mediocre one", rating: 4, status: "archived", watchedAt: `${thisYear}-02-11T12:00:00.000Z` }),
    makeVideo({ id: 5, title: "Before the dates", rating: 10, watchedAt: null }),
    makeVideo({ id: 6, title: "Still open", rating: null, status: "to-watch" }),
];

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderApp(worker: SetupWorker, path = "/entertainment", backendVideos = videos) {
    const backend = createEntertainmentBackend([nileRed, behaind]);
    worker.use(
        ...backend.handlers,
        ...createVideoBackend(backendVideos).handlers,
        ...createKeywordBackend([]).handlers,
        artistsHandler([makeArtist({ id: 1 })]),
    );
    const result = renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/entertainment" element={<EntertainmentPage />} />
                <Route path="/entertainment/:channelId" element={<EntertainmentChannelLayout />}>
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
    test("shows this year's rating and its change on the card, best channel first", async ({ worker }) => {
        renderApp(worker);

        const cards = within(await screen.findByRole("list", { name: "Channels" })).getAllByRole("link");
        expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/entertainment/3", "/entertainment/4"]);
        // (8 + 9 + 4) / 3 = 7, like last year; the archived video counts, too.
        expect(within(cards[0]).getByLabelText("Rating 7")).toBeInTheDocument();
        expect(cards[0]).toHaveTextContent("5 videos");
        expect(cards[1]).toHaveTextContent("0 videos");
    });

    test("names the year when the rating is not from this year", async ({ worker }) => {
        renderApp(worker, "/entertainment", [
            videos[0],
            makeVideo({ entertainmentChannelId: 4, rating: 9, watchedAt: null }),
        ]);

        expect(await screen.findByRole("link", { name: /BeHaind/ })).toHaveTextContent(`(${lastYear})`);
        expect(screen.getByRole("link", { name: /NileRed/ })).toHaveTextContent("(Earlier)");
    });

    test("searches the channels", async ({ worker }) => {
        const { user } = renderApp(worker);
        await screen.findByRole("link", { name: /NileRed/ });

        await user.type(screen.getByRole("searchbox", { name: "Search channels" }), "nile");
        expect(screen.queryByRole("link", { name: /BeHaind/ })).not.toBeInTheDocument();

        await user.type(screen.getByRole("searchbox", { name: "Search channels" }), "x");
        expect(screen.getByText("No channels match your search")).toBeInTheDocument();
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

    test("lists a channel's years with their ratings and those without a date as Earlier", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/3");

        expect(await screen.findByRole("heading", { level: 1, name: "BeHaind" })).toBeInTheDocument();
        const years = screen.getAllByRole("link", { name: /videos \(\d+\)/ });
        expect(years.map((year) => year.getAttribute("aria-label"))).toEqual([
            `${thisYear} videos (3)`, `${lastYear} videos (1)`, "Earlier videos (1)",
        ]);

        await user.click(years[2]);
        expect(screen.getByTestId("current-path").textContent).toBe("/entertainment/3/earlier");
        expect(screen.getByRole("link", { name: /Before the dates/ })).toBeInTheDocument();
    });

    test("shows a year by month with the change of the rating", async ({ worker }) => {
        const { user } = renderApp(worker, `/entertainment/3/${thisYear}`);

        // (9 + 4) / 2 = 6.5 after 8 in January. The newest month is open.
        const february = await screen.findByRole("button", { name: "February videos (2)" });
        expect(february).toHaveTextContent("−1.5");
        const january = screen.getByRole("button", { name: "January videos (1)" });
        expect(january).toHaveTextContent("+1.0");
        // Stays below the channel, although the video belongs to an artist, too.
        expect(screen.getByRole("link", { name: /February one/ })).toHaveAttribute("href", "/entertainment/3/videos/3");

        await user.click(january);
        expect(await screen.findByRole("link", { name: /January one/ })).toBeInTheDocument();
    });

    test("gives a video without an artist a page, and names the artist of one that has one", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/3/videos/4");

        expect(await screen.findByRole("heading", { level: 1, name: "Mediocre one" })).toBeInTheDocument();
        expect(screen.queryByText("Artist")).not.toBeInTheDocument();
        await user.click(within(screen.getByRole("navigation")).getByRole("link", { name: "BeHaind" }));
        await user.click(await screen.findByRole("link", { name: `${thisYear} videos (3)` }));
        await user.click(await screen.findByRole("link", { name: /February one/ }));

        expect(await screen.findByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
    });

    test("deletes a video from its page", async ({ worker }) => {
        const { user } = renderApp(worker, "/entertainment/3/videos/4");

        await user.click(await screen.findByRole("button", { name: "Delete video" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete video" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/entertainment/3"));
    });

    test("removes a channel", async ({ worker }) => {
        const { user, backend } = renderApp(worker, "/entertainment/3");

        await user.click(await screen.findByRole("button", { name: "Delete channel" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete channel" }));

        await waitFor(() => expect(screen.getByTestId("current-path").textContent).toBe("/entertainment"));
        expect(backend.channels).toEqual([nileRed]);
    });

    test("says so when a channel, year or video does not exist", async ({ worker }) => {
        const { unmount } = renderApp(worker, "/entertainment/99");
        expect(await screen.findByText("Channel not found")).toBeInTheDocument();
        unmount();

        const second = renderApp(worker, "/entertainment/3/2001");
        expect(await screen.findByText("No videos seen in 2001")).toBeInTheDocument();
        second.unmount();

        renderApp(worker, "/entertainment/3/videos/99");
        expect(await screen.findByText("Video not found")).toBeInTheDocument();
    });
});
