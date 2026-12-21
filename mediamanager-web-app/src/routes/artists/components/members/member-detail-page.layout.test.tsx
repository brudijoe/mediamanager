// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { createArtistBackend, makeArtist, makeMember } from "@/testing/msw/artists";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { MemberDetailPage } from "./member-detail-page";
import { MemberDetailsPage } from "./member-details-page";

const chaeWon = makeMember({ id: 22, artistId: 1, name: "ChaeWon", aliases: ["Kim Chaewon"] });
const tripleS = makeArtist({ id: 1, name: "tripleS", members: [chaeWon] });
const onVideo = { id: 22, name: "ChaeWon", status: "active" as const, aliases: [], artistName: "tripleS" };
const video = {
    ...testVideo,
    id: 21,
    artistId: 1,
    status: "watched" as const,
    publishedAt: "2026-01-01",
    members: [onVideo],
    highlights: [{
        id: 10,
        videoId: 21,
        description: "Funny Face",
        positionSeconds: 30,
        endSeconds: null,
        rating: null,
        keywords: [],
        members: [onVideo],
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    }],
};

async function renderMemberPage(worker: SetupWorker, width: number, path = "/artists/triples/members/chaewon") {
    // The backend first: resizing takes a moment, in which the page of the test before may still ask for data.
    worker.use(...createArtistBackend([tripleS]).handlers, ...createVideoBackend([video]).handlers);
    await page.viewport(width, 900);
    renderWithQueryClient(
        <div className={pageContainerClassName}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                        <Route path="members/:memberSlug" element={<MemberDetailPage />} />
                        <Route path="members/:memberSlug/details" element={<MemberDetailsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </div>,
    );
}

/** The cards of the member page: name and picture, then the highlights, once their count is loaded. */
async function findMemberCards() {
    const member = await screen.findByRole("link", { name: /^ChaeWon\s*4 details$/ });
    // The count arrives with the videos, a moment after the member.
    const highlights = await screen.findByRole("link", { name: /^Highlights\s*1 highlight$/ });
    return { member: member.getBoundingClientRect(), highlights: highlights.getBoundingClientRect() };
}

/** The card with the member's facts on the details page. */
async function findFactsCard() {
    const status = await screen.findByText("Status", { selector: "dt" });
    return (status.closest('[data-slot="card"]') as HTMLElement).getBoundingClientRect();
}

describe("MemberDetailPage layout", () => {
    test.for([
        { width: 320, cardWidth: 288, sideBySide: false },
        { width: 432, cardWidth: 400, sideBySide: false },
        // A third of the 1440px content, like the cards on the artist page.
        { width: 1920, cardWidth: 451, sideBySide: true },
    ])("shows the member's cards as wide as artist page cards at $width px", async ({ width, cardWidth, sideBySide }, { worker }) => {
        await renderMemberPage(worker, width);

        const { member, highlights } = await findMemberCards();
        expect(Math.round(member.width)).toBe(cardWidth);
        expect(Math.round(highlights.width)).toBe(cardWidth);
        expect(highlights.height).toBe(member.height);
        if (sideBySide) {
            expect(highlights.top).toBe(member.top);
        } else {
            expect(highlights.top).toBeGreaterThan(member.bottom);
        }
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // 768px is the narrowest width with the column, 1920px the desktop.
    test.for([768, 1920])("shows the details as a 320px column left of the placeholder at %i px", async (width, { worker }) => {
        await renderMemberPage(worker, width, "/artists/triples/members/chaewon/details");

        const card = await findFactsCard();
        expect(card.width).toBe(320);
        const placeholder = screen.getByText("Under construction").getBoundingClientRect();
        expect(placeholder.left).toBeGreaterThan(card.right);
        // Edit sits at the bottom right of the card.
        const edit = screen.getByRole("button", { name: "Edit member" }).getBoundingClientRect();
        expect(card.right - edit.right).toBeLessThan(20);
        expect(card.bottom - edit.bottom).toBeLessThan(20);
    });

    test.for([
        { width: 320, cardWidth: 288 },
        { width: 432, cardWidth: 400 },
    ])("puts the placeholder below the details on a $width px phone, without horizontal scrolling", async ({ width, cardWidth }, { worker }) => {
        await renderMemberPage(worker, width, "/artists/triples/members/chaewon/details");

        const card = await findFactsCard();
        expect(card.width).toBe(cardWidth);
        expect(screen.getByText("Under construction").getBoundingClientRect().top).toBeGreaterThan(card.bottom);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
