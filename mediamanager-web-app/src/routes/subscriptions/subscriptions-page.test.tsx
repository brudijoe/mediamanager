import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { SubscribableChannelDto } from "@/api/subscriptions";
import { http } from "@/testing/msw/http";
import { createSubscriptionBackend, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { SubscriptionsPage } from "./subscriptions-page";

const tripleS = { id: 4, name: "tripleS" };
const behaind = makeSubscribableChannel({ youtubeChannelId: "UCbehaind", name: "BeHaind", artists: [] });
const aespa = makeSubscribableChannel({ youtubeChannelId: "UCaespa", name: "aespa", artists: [{ id: 1, name: "aespa", channelType: "official" }] });
const mango = makeSubscribableChannel({ youtubeChannelId: "UCmango", name: "MangoNimYT", artists: [{ ...tripleS, channelType: "fan" }] });
const official = makeSubscribableChannel({
    subscription: makeSubscription({ series: [{ name: "SIGNAL", action: "show" }], hiddenCount: 12 }),
});
// By name, as the backend sends them.
const allChannels = [aespa, behaind, mango, official];

function renderPage(worker: SetupWorker, channels: SubscribableChannelDto[], url = "/subscriptions") {
    const backend = createSubscriptionBackend(channels);
    worker.use(...backend.handlers);
    const result = renderWithQueryClient(<MemoryRouter initialEntries={[url]}><SubscriptionsPage /></MemoryRouter>);
    return { ...result, backend };
}

function pathsIn(list: HTMLElement) {
    return within(list).getAllByRole("link").map((link) => link.getAttribute("href"));
}

/** The artists and Entertainment in order, each with its channels in order. */
async function findGroups() {
    // The first heading of a section shows that the channels are loaded.
    await screen.findAllByRole("heading", { level: 2 });
    return screen.queryAllByRole("list", { name: / channels$|^Entertainment$/ })
        .map((list) => ({ name: list.getAttribute("aria-label"), paths: pathsIn(list) }));
}

const orderAtStart = [
    { name: "tripleS channels", paths: ["/artists/triples/channels/triples-official", "/artists/triples/channels/mangonimyt"] },
    { name: "aespa channels", paths: ["/artists/aespa/channels/aespa"] },
    { name: "Entertainment", paths: ["/entertainment/behaind"] },
];

describe("SubscriptionsPage", () => {
    test("shows the channels below their artist, artists with a subscription first", async ({ worker }) => {
        renderPage(worker, allChannels);

        // The official channel comes before the fan channel, whatever the names.
        expect(await findGroups()).toEqual(orderAtStart);
        expect(screen.getByRole("link", { name: "tripleS" })).toHaveAttribute("href", "/artists/triples");
        const [first, second] = within(screen.getByRole("list", { name: "tripleS channels" })).getAllByRole("listitem");
        expect(first).toHaveTextContent("tripleS officialOfficial·5–50 min·1 series·12 hidden");
        expect(second).toHaveTextContent("MangoNimYTFan");
        expect(second).not.toHaveTextContent("min");
    });

    test("counts the artists, not their channels, and the channels of Entertainment", async ({ worker }) => {
        const { user } = renderPage(worker, allChannels);

        expect(await screen.findByRole("heading", { level: 2, name: "Artists 2" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 2, name: "Entertainment 1" })).toBeInTheDocument();

        // A section without a match is left out.
        await user.type(screen.getByRole("searchbox", { name: "Search artists and channels" }), "mango");
        expect(await screen.findByRole("heading", { level: 2, name: "Artists 1" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { level: 2, name: /Entertainment/ })).not.toBeInTheDocument();
    });

    test("shows the subscribed channels of Entertainment first, below the artists", async ({ worker }) => {
        const nileRed = makeSubscribableChannel({ youtubeChannelId: "UCnilered", name: "NileRed", artists: [], subscription: makeSubscription() });
        renderPage(worker, [aespa, behaind, nileRed]);

        expect(await findGroups()).toEqual([
            orderAtStart[1],
            { name: "Entertainment", paths: ["/entertainment/nilered", "/entertainment/behaind"] },
        ]);
    });

    test("shows a channel of two artists below both", async ({ worker }) => {
        renderPage(worker, [makeSubscribableChannel({
            artists: [{ ...tripleS, channelType: "official" }, { id: 9, name: "Aria", channelType: "fan" }],
        })]);

        expect(await findGroups()).toEqual([
            { name: "Aria channels", paths: ["/artists/aria/channels/triples-official"] },
            { name: "tripleS channels", paths: ["/artists/triples/channels/triples-official"] },
        ]);
    });

    test("subscribes with one click, and nothing moves", async ({ worker }) => {
        const { user, backend } = renderPage(worker, allChannels);

        await user.click(await screen.findByRole("button", { name: "Subscribe to BeHaind" }));

        expect(await screen.findByRole("button", { name: "Unsubscribe from BeHaind" })).toBeInTheDocument();
        expect(backend.channels.find((channel) => channel.name === "BeHaind")?.subscription).not.toBeNull();
        expect(await findGroups()).toEqual(orderAtStart);
        expect(screen.getByRole("list", { name: "Entertainment" })).toHaveTextContent("5–50 min");
    });

    test("asks before unsubscribing, because the rules are deleted", async ({ worker }) => {
        const { user, backend } = renderPage(worker, [official]);

        await user.click(await screen.findByRole("button", { name: "Unsubscribe from tripleS official" }));
        const dialog = await screen.findByRole("dialog", { name: "Unsubscribe from this channel?" });
        expect(backend.channels[0].subscription).not.toBeNull();
        await user.click(within(dialog).getByRole("button", { name: "Unsubscribe" }));

        expect(await screen.findByRole("button", { name: "Subscribe to tripleS official" })).toBeInTheDocument();
        // It closes a moment after the list has changed.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.channels[0].subscription).toBeNull();
    });

    test("says why subscribing failed", async ({ worker }) => {
        const { user } = renderPage(worker, [makeSubscribableChannel()]);
        // Added last, so it answers before the backend.
        worker.use(http.post("/subscriptions", ({ response }) => response(404).json({ error: "This channel is not saved." })));

        await user.click(await screen.findByRole("button", { name: "Subscribe to tripleS official" }));

        const dialog = await screen.findByRole("dialog", { name: "Could not subscribe" });
        expect(within(dialog).getByRole("alert")).toHaveTextContent("This channel is not saved.");
        await user.click(within(dialog).getAllByRole("button", { name: "Close" })[0]);
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    test("finds all channels of an artist, or one channel by its name, and keeps the search in the URL", async ({ worker }) => {
        const { user } = renderPage(worker, allChannels, "/subscriptions?q=triples");
        expect(await findGroups()).toEqual([orderAtStart[0]]);

        const search = screen.getByRole("searchbox", { name: "Search artists and channels" });
        await user.clear(search);
        await user.type(search, "mango");
        expect(await findGroups()).toEqual([{ name: "tripleS channels", paths: ["/artists/triples/channels/mangonimyt"] }]);

        await user.type(search, "xyz");
        expect(await screen.findByText("No channels match your search")).toBeInTheDocument();
    });

    test("filters by artists or Entertainment, together with the search", async ({ worker }) => {
        const { user } = renderPage(worker, allChannels);
        await findGroups();

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("menuitemradio", { name: "Entertainment" }));
        await waitFor(async () => expect(await findGroups()).toEqual([orderAtStart[2]]));

        await user.type(screen.getByRole("searchbox", { name: "Search artists and channels" }), "aespa");
        expect(await screen.findByText("No channels match your search and filters")).toBeInTheDocument();
    });

    test("keeps the filter in the URL", async ({ worker }) => {
        renderPage(worker, allChannels, "/subscriptions?section=artists");
        expect(await findGroups()).toEqual([orderAtStart[0], orderAtStart[1]]);
    });

    test("offers no filter, and ignores one in the URL, while all channels belong to artists", async ({ worker }) => {
        renderPage(worker, [official], "/subscriptions?section=entertainment");

        expect(await findGroups()).toHaveLength(1);
        expect(screen.queryByRole("button", { name: "Filters" })).not.toBeInTheDocument();
    });

    test("says when a check failed, and when no channel is saved", async ({ worker }) => {
        const { unmount } = renderPage(worker, [makeSubscribableChannel({ subscription: makeSubscription({ lastCheckFailed: true }) })]);
        expect(await screen.findByText("Check failed")).toBeInTheDocument();
        unmount();

        renderPage(worker, []);
        expect(await screen.findByText("No channels yet")).toBeInTheDocument();
    });
});
