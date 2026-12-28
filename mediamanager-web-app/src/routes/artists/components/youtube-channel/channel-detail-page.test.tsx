import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import type { SubscribableChannelDto } from "@/api/subscriptions";
import { createArtistBackend, makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { createSubscriptionBackend, makeSubscribableChannel, makeSubscription } from "@/testing/msw/subscriptions";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { ChannelDetailPage } from "./channel-detail-page";

const channel = makeChannel({
    id: 8,
    name: "tripleS official",
    url: "https://www.youtube.com/@triplescosmos/videos",
    imageFile: "channels/0b5e7a8c-1111-4222-8333-944445555666.jpg",
    createdAt: "2026-03-12T10:00:00.000Z",
});

function CurrentLocation() {
    const location = useLocation();
    return <p data-testid="current-location">{location.pathname + location.search}</p>;
}

const members = [
    makeMember({ id: 1, name: "ChaeYeon" }),
    makeMember({ id: 2, name: "NaKyoung" }),
    makeMember({ id: 3, name: "JiWoo" }),
];

function renderChannelPage(worker: SetupWorker, path = "/artists/triples/channels/triples-official", shownChannel = channel, subscribable: SubscribableChannelDto[] = []) {
    const backend = createArtistBackend([makeArtist({ members, youtubeChannels: [shownChannel] })]);
    const subscriptionBackend = createSubscriptionBackend(subscribable);
    worker.use(...backend.handlers, ...subscriptionBackend.handlers);
    const rendered = renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentLocation />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route index element={<p>Artist page</p>} />
                    <Route path="channels" element={<p>Channels page</p>} />
                    <Route path="channels/:channel" element={<ChannelDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
    return { ...rendered, backend, subscriptionBackend };
}

/** The value next to a label in the channel's facts card. */
function detailValue(label: string) {
    return screen.getByText(label, { selector: "[data-slot=card] dt" }).nextElementSibling;
}

describe("ChannelDetailPage", () => {
    test("shows the channel with a breadcrumb back to the channels page", async ({ worker }) => {
        renderChannelPage(worker);

        expect(await screen.findByRole("heading", { level: 1, name: "tripleS official" })).toBeInTheDocument();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Channels" })).toHaveAttribute("href", "/artists/triples/channels");
        expect(await screen.findByRole("img", { name: "Picture of tripleS official" })).toHaveAttribute("src", "/api/images/channels/0b5e7a8c-1111-4222-8333-944445555666.jpg");
        expect(detailValue("Type")).toHaveTextContent("Official");
        expect(detailValue("URL")).toHaveTextContent("https://www.youtube.com/@triplescosmos/videos");
        expect(detailValue("Added")).toHaveTextContent("12.03.2026");
        const youTubeLink = screen.getByRole("link", { name: "https://www.youtube.com/@triplescosmos/videos" });
        expect(youTubeLink).toHaveAttribute("href", "https://www.youtube.com/@triplescosmos/videos");
        expect(youTubeLink).toHaveAttribute("target", "_blank");
        expect(screen.getByRole("button", { name: "Copy link to tripleS official" })).toBeInTheDocument();
    });

    test("shows the name in the URL when it is opened by the channel's id", async ({ worker }) => {
        renderChannelPage(worker, "/artists/triples/channels/8");

        expect(await screen.findByRole("heading", { level: 1, name: "tripleS official" })).toBeInTheDocument();
        expect(screen.getByTestId("current-location").textContent).toBe("/artists/triples/channels/triples-official");
    });

    test("stays on the channel when a new link brings another name", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker);
        const renamed = { ...channel, name: "Cosmos" };
        // Added last, so it answers first. The backend reads the name from YouTube again.
        worker.use(
            http.patch("/artists/youtube-channels/{id}", ({ response }) => {
                worker.use(...createArtistBackend([{ ...backend.artists[0], youtubeChannels: [renamed] }]).handlers);
                return response(200).json(renamed);
            }),
        );

        await user.click(await screen.findByRole("button", { name: "Edit channel" }));
        await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Save channel" }));

        expect(await screen.findByRole("heading", { level: 1, name: "Cosmos" })).toBeInTheDocument();
        expect(screen.getByTestId("current-location").textContent).toBe("/artists/triples/channels/cosmos");
    });

    test("saves a new URL from the edit dialog", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker);
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));

        const dialog = await screen.findByRole("dialog");
        const input = within(dialog).getByLabelText("YouTube channel URL");
        await user.clear(input);
        await user.type(input, "https://www.youtube.com/@newchannel");
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].youtubeChannels[0].url).toBe("https://www.youtube.com/@newchannel");
    });

    test("changes the type from the edit dialog", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker);
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));

        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByLabelText("Type"));
        await user.click(await screen.findByRole("option", { name: "Fan" }));
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].youtubeChannels[0].type).toBe("fan");
        expect(detailValue("Type")).toHaveTextContent("Fan");
    });

    test("turns a pasted YouTube Music link into a music channel", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker);
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));

        const dialog = await screen.findByRole("dialog");
        const input = within(dialog).getByLabelText("YouTube channel URL");
        await user.clear(input);
        await user.click(input);
        await user.paste("https://music.youtube.com/@effi3e");
        expect(within(dialog).getByLabelText("Type")).toHaveTextContent("Music");
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        expect(await screen.findByRole("link", { name: "https://music.youtube.com/@effi3e" }))
            .toHaveAttribute("title", "Open on YouTube Music");
        expect(backend.artists[0].youtubeChannels[0].type).toBe("music");
    });

    test("links to the members who run the channel", async ({ worker }) => {
        renderChannelPage(worker, undefined, { ...channel, type: "member", memberIds: [1, 2] });

        await screen.findByRole("heading", { level: 1, name: "tripleS official" });
        const links = within(detailValue("Members") as HTMLElement).getAllByRole("link");
        expect(links.map((link) => link.getAttribute("href"))).toEqual([
            "/artists/triples/members/chaeyeon",
            "/artists/triples/members/nakyoung",
        ]);
    });

    test("shows a dash while nobody knows who runs a member channel, and no members row for an official one", async ({ worker }) => {
        const { user } = renderChannelPage(worker);
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));
        expect(screen.queryByText("Members", { selector: "dt" })).not.toBeInTheDocument();

        // The members are optional, so the type alone can be saved.
        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByLabelText("Type"));
        await user.click(await screen.findByRole("option", { name: "Member" }));
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        await waitFor(() => expect(detailValue("Members")).toHaveTextContent("—"));
    });

    test("chooses the members of a member channel in the edit dialog", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker, undefined, { ...channel, type: "member", memberIds: [1] });
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("button", { name: "ChaeYeon" })).toHaveAttribute("aria-pressed", "true");
        await user.click(within(dialog).getByRole("button", { name: "ChaeYeon" }));
        await user.click(within(dialog).getByRole("button", { name: "NaKyoung" }));
        await user.click(within(dialog).getByRole("button", { name: "JiWoo" }));
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].youtubeChannels[0].memberIds).toEqual([2, 3]);
        expect(detailValue("Members")).toHaveTextContent("NaKyoungJiWoo");
    });

    test("asks for members only while the type is Member, and drops them with another type", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker, undefined, { ...channel, type: "member", memberIds: [1] });
        await user.click(await screen.findByRole("button", { name: "Edit channel" }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("group", { name: "Members who run the channel" })).toBeInTheDocument();
        await user.click(within(dialog).getByLabelText("Type"));
        await user.click(await screen.findByRole("option", { name: "Fan" }));
        expect(within(dialog).queryByRole("group", { name: "Members who run the channel" })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].youtubeChannels[0].memberIds).toEqual([]);
    });

    test("deletes the channel with the trash icon and returns to the channels page", async ({ worker }) => {
        const { user, backend } = renderChannelPage(worker);

        // The first click only asks.
        await user.click(await screen.findByRole("button", { name: "Delete channel" }));
        const dialog = await screen.findByRole("dialog", { name: "Delete this channel?" });
        expect(backend.artists[0].youtubeChannels).toHaveLength(1);
        await user.click(within(dialog).getByRole("button", { name: "Delete channel" }));

        await waitFor(() => expect(screen.getByTestId("current-location").textContent).toBe("/artists/triples/channels"));
        expect(backend.artists[0].youtubeChannels).toHaveLength(0);
    });

    test("subscribes with the bell, which brings the rules", async ({ worker }) => {
        const { user, subscriptionBackend } = renderChannelPage(
            worker, undefined, { ...channel, youtubeChannelId: "UCtriples" }, [makeSubscribableChannel()],
        );

        await user.click(await screen.findByRole("button", { name: "Subscribe to tripleS official" }));

        expect(await screen.findByRole("button", { name: "Edit rules" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Unsubscribe from tripleS official" })).toBeInTheDocument();
        expect(subscriptionBackend.channels[0].subscription).not.toBeNull();
    });

    test("has no bell for a channel that cannot be subscribed to, e.g. one of YouTube Music", async ({ worker }) => {
        const { queryClient } = renderChannelPage(
            worker, undefined, { ...channel, type: "music", youtubeChannelId: "UCmusic" },
            [makeSubscribableChannel({ subscription: makeSubscription() })],
        );

        await screen.findByRole("heading", { level: 1, name: "tripleS official" });
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(screen.queryByRole("button", { name: /subscribe/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Subscription" })).not.toBeInTheDocument();
    });

    test("shows not found for an unknown channel", async ({ worker }) => {
        renderChannelPage(worker, "/artists/triples/channels/99");
        expect(await screen.findByText("Channel not found")).toBeInTheDocument();
    });
});
