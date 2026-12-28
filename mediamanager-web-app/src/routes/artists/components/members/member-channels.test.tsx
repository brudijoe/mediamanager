import { screen, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { createArtistBackend, makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { ArtistMembersPage } from "../artist/artist-section-pages";
import { MemberChannelsPage } from "./member-channels-page";
import { MemberDetailPage } from "./member-detail-page";

// ChaeYeon runs one channel alone and one with NaKyoung; JiWoo runs none.
const artist = makeArtist({
    members: [
        makeMember({ id: 1, name: "ChaeYeon" }),
        makeMember({ id: 2, name: "NaKyoung" }),
        makeMember({ id: 3, name: "JiWoo" }),
    ],
    youtubeChannels: [
        makeChannel({ id: 8, name: "tripleS official" }),
        makeChannel({ id: 17, name: "KimChaeYeon", type: "member", memberIds: [1] }),
        makeChannel({ id: 18, name: "Together", type: "member", memberIds: [1, 2] }),
    ],
});

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

function renderPage(worker: SetupWorker, path: string) {
    worker.use(...createArtistBackend([artist]).handlers, ...createVideoBackend([]).handlers);
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentPath />
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route path="members" element={<ArtistMembersPage />} />
                    <Route path="members/:memberSlug" element={<MemberDetailPage />} />
                    <Route path="members/:memberSlug/channels" element={<MemberChannelsPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

describe("channels of a member", () => {
    test("counts the channels in the member list, only for members who run one", async ({ worker }) => {
        renderPage(worker, "/artists/triples/members");

        expect(await screen.findByRole("link", { name: "Open ChaeYeon" })).toHaveTextContent("2 channels");
        expect(screen.getByRole("link", { name: "Open NaKyoung" })).toHaveTextContent("1 channel");
        expect(screen.getByRole("link", { name: "Open JiWoo" })).not.toHaveTextContent("channel");
    });

    test("opens the member's channels from a card on the member page", async ({ worker }) => {
        const { user } = renderPage(worker, "/artists/triples/members/chaeyeon");

        await user.click(await screen.findByRole("link", { name: /^Channels\s*2 channels$/ }));

        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/chaeyeon/channels");
        const list = screen.getByRole("list", { name: "ChaeYeon channels" });
        const links = within(list).getAllByRole("link");
        expect(links.map((link) => link.getAttribute("href"))).toEqual([
            "/artists/triples/channels/kimchaeyeon",
            "/artists/triples/channels/together",
        ]);
    });

    test("shows no channels card for a member without one, and an old link leads to the member", async ({ worker }) => {
        renderPage(worker, "/artists/triples/members/jiwoo/channels");

        expect(await screen.findByRole("list", { name: "JiWoo sections" })).toBeInTheDocument();
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/members/jiwoo");
        expect(screen.queryByRole("link", { name: /^Channels/ })).not.toBeInTheDocument();
    });

    test("shows not found for an unknown member", async ({ worker }) => {
        renderPage(worker, "/artists/triples/members/nobody/channels");
        expect(await screen.findByText("Member not found")).toBeInTheDocument();
    });
});
