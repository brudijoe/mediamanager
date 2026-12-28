// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import type { SetupWorker } from "msw/browser";
import { pageContainerClassName } from "@/components/layout/page-container";
import { createSubscriptionBackend, makeHiddenVideo, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { DetailRow } from "@/components/common/detail-card";
import { ChannelPageLayout } from "./components/channel-page-layout";
import { SubscriptionsPage } from "./subscriptions-page";

const longName = "AVeryLongNameWithoutAnySpacesThatHasToBreakSomewhere";
const channels = [
    makeSubscribableChannel({
        subscription: makeSubscription({
            series: [{ name: "SSSnack", action: "show" }, { name: longName, action: "hide" }],
            hiddenCount: 13,
            lastCheckFailed: true,
        }),
    }),
    makeSubscribableChannel({ youtubeChannelId: "UClong", name: longName, artists: [] }),
];

const channelPage = (
    <ChannelPageLayout
        channel={{ name: "tripleS official", url: "https://www.youtube.com/@triplescosmos/videos", imageFile: null, youtubeChannelId: "UCtriples", createdAt: "2026-12-03T10:00:00.000Z" }}
        parents={[{ label: "Artists", to: "/artists" }, { label: "tripleS", to: "/artists/triples" }, { label: "Channels", to: "/artists/triples/channels" }]}
        actions={<button type="button">Edit channel</button>}
    >
        <DetailRow label="Type">Official</DetailRow>
    </ChannelPageLayout>
);

function renderAt(worker: SetupWorker, url: string, shownChannels = channels) {
    worker.use(...createSubscriptionBackend(shownChannels, {
        hiddenVideos: [makeHiddenVideo({ title: longName, reason: "series", seriesName: longName })],
        suggestions: [{ name: "SIGNAL", videoCount: 5 }, { name: longName.repeat(2), videoCount: 2 }],
    }).handlers);
    return renderWithQueryClient(
        <div className={pageContainerClassName}>
            <MemoryRouter initialEntries={[url]}>
                <Routes>
                    <Route path="/subscriptions" element={<SubscriptionsPage />} />
                    <Route path="/channel" element={channelPage} />
                </Routes>
            </MemoryRouter>
        </div>,
    );
}

describe("Subscriptions layout", () => {
    test.for([320, 432, 1920])("the list fits at %i px, and the bell is not part of the link", async (width, { worker }) => {
        await page.viewport(width, 900);
        renderAt(worker, "/subscriptions");
        const bell = await screen.findByRole("button", { name: "Unsubscribe from tripleS official" });

        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
        const box = bell.getBoundingClientRect();
        expect(bell.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))).toBe(true);
    });

    test("the cards of a wide screen leave no gaps, and none moves when a bell is clicked", async ({ worker }) => {
        await page.viewport(1920, 900);
        const fanNames = ["MangoNimYT", "PandanimRS", "Woni"];
        const { user } = renderAt(worker, "/subscriptions", [
            makeSubscribableChannel({ subscription: makeSubscription() }),
            ...fanNames.map((name) => makeSubscribableChannel({ youtubeChannelId: name, name, artists: [{ id: 4, name: "tripleS", channelType: "fan" }] })),
            ...["aespa", "ITZY", "IVE", "NMIXX", "RESCENE"].map((name, index) => makeSubscribableChannel({
                youtubeChannelId: name, name, artists: [{ id: index + 10, name, channelType: "official" }],
            })),
            ...["BeHaind", "NileRed", "Veritasium", "Zeit"].map((name) => makeSubscribableChannel({ youtubeChannelId: name, name, artists: [] })),
        ]);
        const list = await screen.findByRole("list", { name: "Artists" });
        function cardBoxes() {
            return within(list).getAllByRole("heading", { level: 3 })
                .map((heading) => heading.closest("[data-slot=card]")!.getBoundingClientRect())
                .map(({ left, top, bottom }) => ({ left: Math.round(left), top: Math.round(top), bottom: Math.round(bottom) }));
        }

        /** The cards of Entertainment, which are beside each other. */
        function channelBoxes() {
            return within(screen.getByRole("list", { name: "Entertainment" })).getAllByRole("listitem")
                .map((card) => card.getBoundingClientRect())
                .map(({ left, top }) => ({ left: Math.round(left), top: Math.round(top) }));
        }

        const channelCards = channelBoxes();
        expect(new Set(channelCards.slice(0, 3).map((card) => card.top)).size).toBe(1);
        expect(channelCards[3].left).toBe(channelCards[0].left);
        const boxes = cardBoxes();
        expect(new Set(boxes.map((box) => box.left)).size).toBe(3);
        // The next section starts below the longest column, 24px like the columns of a StatusBoard.
        const heading = screen.getByRole("heading", { name: /^Entertainment/ }).getBoundingClientRect();
        expect(Math.round(heading.top)).toBe(Math.max(...boxes.map((box) => box.bottom)) + 24);
        for (const [index, box] of boxes.entries()) {
            const previous = boxes[index - 1];
            const startsColumn = previous?.left !== box.left;
            // 12px below the card above, or at the top of the next column.
            expect(box.top).toBe(startsColumn ? boxes[0].top : previous.bottom + 12);
        }

        await user.click(screen.getByRole("button", { name: "Subscribe to BeHaind" }));
        await user.click(screen.getByRole("button", { name: "Subscribe to aespa" }));
        await screen.findByRole("button", { name: "Unsubscribe from BeHaind" });
        await screen.findByRole("button", { name: "Unsubscribe from aespa" });
        expect(cardBoxes()).toEqual(boxes);
        expect(channelBoxes()).toEqual(channelCards);
    });

    test.for([320, 432, 1920])("the rules and hidden videos fit at %i px", async (width, { worker }) => {
        await page.viewport(width, 900);
        const { user } = renderAt(worker, "/channel");
        const hiddenVideos = await screen.findByRole("list", { name: "Hidden videos" });

        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
        // A long name breaks in the badge of a hidden video, which stays inside its row ...
        const row = within(hiddenVideos).getByRole("listitem").getBoundingClientRect();
        expect(screen.getByText(`Series: ${longName}`).getBoundingClientRect().right).toBeLessThan(row.right);

        await user.click(screen.getByRole("button", { name: "Edit rules" }));
        await screen.findByRole("group", { name: "Suggested series" });
        // ... and in the dialog, which is no wider than its buttons at the bottom right.
        const series = screen.getByRole("group", { name: "Series" }).getBoundingClientRect();
        expect(series.right).toBeLessThanOrEqual(screen.getByRole("button", { name: "Save rules" }).getBoundingClientRect().right + 1);
    });

    test("the bell stays under the mouse, and the buttons beside it do not move, when the subscription appears", async ({ worker }) => {
        await page.viewport(1920, 900);
        const { user } = renderAt(worker, "/channel", [makeSubscribableChannel({ subscription: null })]);
        const bell = await screen.findByRole("button", { name: "Subscribe to tripleS official" });
        const before = bell.getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit channel" });

        await user.click(bell);
        await screen.findByRole("button", { name: "Edit rules" });
        // Their request would otherwise arrive after the test.
        await screen.findByRole("list", { name: "Hidden videos" });

        // "Subscribed" is longer than "Subscribe": the bell grows to the left, away from "Edit".
        const after = screen.getByRole("button", { name: "Unsubscribe from tripleS official" }).getBoundingClientRect();
        expect([after.right, after.top]).toEqual([before.right, before.top]);
        expect(after.left).toBeLessThanOrEqual(before.left);
        expect(edit.getBoundingClientRect().left).toBe(after.right + 8);
    });

    test.for([
        { width: 1024, lines: 2 },
        { width: 1535, lines: 2 },
        { width: 1536, lines: 1 },
        { width: 1920, lines: 1 },
    ])("the rules take $lines line(s) at $width px, and a long list of series does not wrap the last check", async ({ width, lines }, { worker }) => {
        await page.viewport(width, 900);
        const series = Array.from({ length: 12 }, (_, index) => ({ name: `Series ${index}`, action: index % 2 === 0 ? "show" as const : "hide" as const }));
        renderAt(worker, "/channel", [makeSubscribableChannel({ subscription: makeSubscription({ series }) })]);
        const section = within(await screen.findByRole("region", { name: "Subscription" }));
        // Their request would otherwise arrive after the test.
        await section.findByRole("list", { name: "Hidden videos" });

        const labels = section.getAllByRole("term").map((label) => label.getBoundingClientRect());
        expect(labels).toHaveLength(4);
        expect(new Set(labels.map((label) => label.top)).size).toBe(lines);
        // The first label of each line starts at the left edge.
        expect(labels[4 - 4 / lines].left).toBe(labels[0].left);
        expect(section.getAllByRole("definition")[3].getBoundingClientRect().height).toBe(20);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    });

    test("on a phone a long breadcrumb wraps beside the page's buttons, which show only their icons", async ({ worker }) => {
        await page.viewport(432, 900);
        renderAt(worker, "/channel");
        // Their request would otherwise arrive after the test.
        await screen.findByRole("list", { name: "Hidden videos" });
        const bell = screen.getByRole("button", { name: "Unsubscribe from tripleS official" }).getBoundingClientRect();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" }).getBoundingClientRect();

        expect(bell.width).toBe(32);
        expect(bell.left).toBeGreaterThan(breadcrumb.right);
        expect(bell.top).toBeLessThan(breadcrumb.bottom);
    });
});
