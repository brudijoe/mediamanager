import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { SubscriptionDto } from "@/api/subscriptions";
import { http } from "@/testing/msw/http";
import { createSubscriptionBackend, makeHiddenVideo, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ChannelPageLayout } from "./channel-page-layout";

const channel = { name: "tripleS official", url: "https://www.youtube.com/@triplescosmos/videos", imageFile: null, createdAt: "2026-12-03T10:00:00.000Z" };
const signal = { name: "SIGNAL", action: "show" } as const;
const teaser = makeHiddenVideo({ title: "Teaser", durationSeconds: 40 });
const secretBase = makeHiddenVideo({
    youtubeVideoId: "secretbase1",
    title: "SecretBase EP.4",
    publishedAt: "2026-12-20T10:00:00.000Z",
    reason: "series",
    seriesName: "SecretBase",
});

function renderChannel(worker: SetupWorker, subscription: SubscriptionDto | null = makeSubscription(), youtubeChannelId = "UCtriples", hiddenVideos = [teaser, secretBase]) {
    const videoBackend = createVideoBackend([]);
    const backend = createSubscriptionBackend([makeSubscribableChannel({ subscription })], {
        hiddenVideos,
        suggestions: [{ name: "SSSnack", videoCount: 4 }],
        videoBackend,
    });
    worker.use(...videoBackend.handlers, ...backend.handlers);
    const result = renderWithQueryClient(
        <MemoryRouter>
            <ChannelPageLayout channel={{ ...channel, youtubeChannelId }} parents={[]} actions={null}>{null}</ChannelPageLayout>
        </MemoryRouter>,
    );
    return { ...result, backend, videoBackend };
}

type Rendered = ReturnType<typeof renderChannel>;

async function openRules(user: Rendered["user"]) {
    await user.click(await screen.findByRole("button", { name: "Edit rules" }));
    await screen.findByRole("dialog", { name: "Edit rules" });
}

function saveButton() {
    return screen.getByRole("button", { name: "Save rules" });
}

async function waitUntilSaved(backend: Rendered["backend"], rules: Partial<SubscriptionDto>) {
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(backend.channels[0].subscription).toMatchObject(rules);
}

/** The value beside a label. */
function fact(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
}

describe("ChannelPageLayout", () => {
    test("shows the rules", async ({ worker }) => {
        const series = [signal, { name: "SSSnack", action: "show" as const }];
        renderChannel(worker, makeSubscription({ series }));

        await screen.findByRole("heading", { level: 2, name: "Subscription" });
        expect([fact("Shown series"), fact("Hidden series"), fact("Everything else")]).toEqual(["SIGNAL, SSSnack", "—", "5–50 min"]);
    });

    test("adds a typed series with Enter and a suggested one with a click, and saves them", async ({ worker }) => {
        const { user, backend } = renderChannel(worker);
        await openRules(user);

        await user.type(screen.getByLabelText("Text in the title"), "SecretBase{Enter}");
        await user.click(await screen.findByRole("button", { name: "SSSnack 4" }));
        await user.click(within(screen.getByRole("radiogroup", { name: "SSSnack" })).getByRole("radio", { name: "Show" }));

        // Used, so it is no longer suggested, and nothing is saved yet.
        expect(screen.queryByRole("button", { name: "SSSnack 4" })).not.toBeInTheDocument();
        expect(backend.channels[0].subscription?.series).toEqual([]);

        await user.click(saveButton());
        await waitUntilSaved(backend, { series: [{ name: "SecretBase", action: "hide" }, { name: "SSSnack", action: "show" }] });
        await waitFor(() => expect([fact("Shown series"), fact("Hidden series")]).toEqual(["SSSnack", "SecretBase"]));
    });

    test("saves a typed series without a click on 'Add series'", async ({ worker }) => {
        const { user, backend } = renderChannel(worker);
        await openRules(user);

        await user.type(screen.getByLabelText("Text in the title"), " SecretBase ");
        await user.click(saveButton());

        await waitUntilSaved(backend, { series: [{ name: "SecretBase", action: "hide" }] });
    });

    test("forgets the changes when the dialog is cancelled", async ({ worker }) => {
        const { user, backend } = renderChannel(worker, makeSubscription({ series: [signal] }));
        await openRules(user);
        await user.click(screen.getByRole("button", { name: "Remove SIGNAL" }));
        await user.click(screen.getByRole("radio", { name: "Hide all" }));
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await openRules(user);

        expect(screen.getByRole("button", { name: "Remove SIGNAL" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "By length" })).toBeChecked();
        expect(backend.channels[0].subscription).toMatchObject({ series: [signal], everythingElse: "length" });
    });

    test("does not add a series twice, whatever its case", async ({ worker }) => {
        const { user } = renderChannel(worker, makeSubscription({ series: [signal] }));
        await openRules(user);

        await user.type(screen.getByLabelText("Text in the title"), "signal");

        expect(screen.getByRole("alert")).toHaveTextContent("This series is already in the list.");
        expect(screen.getByRole("button", { name: "Add series" })).toBeDisabled();
    });

    test("removes a series", async ({ worker }) => {
        const { user, backend } = renderChannel(worker, makeSubscription({ series: [signal] }));
        await openRules(user);

        await user.click(screen.getByRole("button", { name: "Remove SIGNAL" }));
        await user.click(saveButton());

        await waitUntilSaved(backend, { series: [] });
    });

    test("saves the chosen limits", async ({ worker }) => {
        const { user, backend } = renderChannel(worker);
        await openRules(user);
        const shortest = within(screen.getByRole("radiogroup", { name: "Shortest length in minutes" }));
        const longest = within(screen.getByRole("radiogroup", { name: "Longest length in minutes" }));
        expect(shortest.getByRole("radio", { name: "5" })).toBeChecked();
        expect(longest.getByRole("radio", { name: "50" })).toBeChecked();

        await user.click(shortest.getByRole("radio", { name: "10" }));
        await user.click(longest.getByRole("radio", { name: "No limit" }));
        await user.click(saveButton());

        await waitUntilSaved(backend, { minSeconds: 600, maxSeconds: null });
        await waitFor(() => expect(fact("Everything else")).toBe("From 10 min"));
    });

    test("keeps a saved limit that is not among the choices", async ({ worker }) => {
        const { user, backend } = renderChannel(worker, makeSubscription({ minSeconds: 450 }));
        await openRules(user);

        const shortest = within(screen.getByRole("radiogroup", { name: "Shortest length in minutes" }));
        expect(shortest.getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["No limit", "3", "5", "7.5", "10", "15", "20"]);
        expect(shortest.getByRole("radio", { name: "7.5" })).toBeChecked();
        await user.click(saveButton());

        await waitUntilSaved(backend, { minSeconds: 450 });
    });

    test("hides everything but the series, and keeps the limits for later", async ({ worker }) => {
        const { user, backend } = renderChannel(worker);
        await openRules(user);

        await user.click(screen.getByRole("radio", { name: "Hide all" }));
        expect(screen.queryByRole("radiogroup", { name: "Shortest length in minutes" })).not.toBeInTheDocument();
        await user.click(saveButton());

        await waitUntilSaved(backend, { everythingElse: "hide", minSeconds: 300, maxSeconds: 3000 });
        await waitFor(() => expect(fact("Everything else")).toBe("Hidden"));
    });

    test("keeps the changes and says why saving failed", async ({ worker }) => {
        const { user } = renderChannel(worker);
        // Added last, so it answers before the backend.
        worker.use(http.put("/subscriptions/{youtubeChannelId}", ({ response }) =>
            response(404).json({ error: "This channel is not subscribed to." })));
        await openRules(user);

        await user.click(screen.getByRole("radio", { name: "Show all" }));
        await user.click(saveButton());

        expect(await screen.findByRole("alert")).toHaveTextContent("This channel is not subscribed to.");
        expect(screen.getByRole("radio", { name: "Show all" })).toBeChecked();
        expect(saveButton()).toBeEnabled();
    });

    test("lists the hidden videos with the reason, and puts one into To-Watch", async ({ worker }) => {
        const { user, videoBackend } = renderChannel(worker);

        const list = await screen.findByRole("list", { name: "Hidden videos" });
        const [first, second] = within(list).getAllByRole("listitem");
        expect(first).toHaveTextContent("Too short");
        expect(second).toHaveTextContent("Series: SecretBase");
        expect(within(list).queryByRole("button", { name: /Dismiss/ })).not.toBeInTheDocument();
        // The page already names the channel.
        expect(within(list).queryByRole("link")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Add Teaser to To-Watch" }));

        await waitFor(() => expect(first).toHaveTextContent("In To-Watch"));
        expect(videoBackend.videos.map((video) => video.url)).toEqual([teaser.url]);
        // The row stays, so the next one does not slide under the mouse.
        expect(within(list).getAllByRole("listitem")).toHaveLength(2);
        expect(screen.getByText("1 video")).toBeInTheDocument();
    });

    test("says when the rules hide nothing", async ({ worker }) => {
        renderChannel(worker, makeSubscription(), "UCtriples", []);
        expect(await screen.findByText("No hidden videos")).toBeInTheDocument();
    });

    test("warns when the last check failed", async ({ worker }) => {
        renderChannel(worker, makeSubscription({ lastCheckFailed: true }));
        expect(await screen.findByText("The last check failed")).toBeInTheDocument();
    });

    test.for([
        ["is not subscribed to", "UCtriples"],
        ["cannot be subscribed to", "UCmusic"],
    ] as const)("shows only the channel's own facts when it %s", async ([, youtubeChannelId], { worker }) => {
        const { queryClient } = renderChannel(worker, null, youtubeChannelId);

        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(screen.getAllByRole("term").map((label) => label.textContent)).toEqual(["URL", "Added"]);
        expect(screen.queryByRole("heading", { name: "Subscription" })).not.toBeInTheDocument();
    });
});
