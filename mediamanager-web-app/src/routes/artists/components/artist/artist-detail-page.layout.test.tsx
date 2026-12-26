// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { page } from "vitest/browser";
import { describe, expect } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { ArtistsPage } from "../../artists-page";
import { ArtistDetailLayout } from "./artist-detail-layout";
import { ArtistDetailPage } from "./artist-detail-page";
import { ArtistDetailsPage } from "./artist-details-page";

const tripleS = makeArtist({
    id: 1,
    name: "tripleS",
    debutDate: "2022-05-13",
    contractEnd: { date: "2029-05-13", likelyRenewed: false },
    youtubeChannels: [makeChannel({ id: 1 })],
    members: Array.from({ length: 24 }, (_, index) => makeMember({ id: index + 1, artistId: 1, name: `Member ${index + 1}`, status: index < 2 ? "former" : "active" })),
});

// Many videos, releases and members, so the counts on the cards are as long as they get.
const videos = Array.from({ length: 43 }, (_, index) => ({ ...testVideo, id: index + 1, artistId: 1, status: "watched" as const }));
const albums = Array.from({ length: 12 }, (_, index) => makeAlbum({ id: index + 1, artistId: 1, status: "listened" }));

// Shares a member with ARTMS, so the page also shows the related card.
const heeJin = makeMember({
    id: 99,
    artistId: 1,
    name: "HeeJin",
    otherGroups: [{ artistId: 2, artistName: "ARTMS", memberName: "HeeJin", isPast: false }],
});
const withRelated = [{ ...tripleS, members: [...tripleS.members, heeJin] }, makeArtist({ id: 2, name: "ARTMS" })];

async function renderArtistPage(worker: SetupWorker, width: number, artists = [tripleS], path = "/artists/triples") {
    worker.use(...createArtistBackend(artists).handlers, ...createVideoBackend(videos).handlers, ...createAlbumBackend(albums).handlers, ...createKeywordBackend([]).handlers);
    await page.viewport(width, 900);
    renderWithQueryClient(
        <div className={pageContainerClassName}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/artists" element={<ArtistsPage />} />
                    <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                        <Route index element={<ArtistDetailPage />} />
                        <Route path="details" element={<ArtistDetailsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </div>,
    );
}

/** The section cards, once their counts are loaded. */
async function findSectionCards() {
    const list = await screen.findByRole("list", { name: "tripleS sections" });
    await waitFor(() => expect(within(list).getByRole("link", { name: /^Videos/ })).toHaveTextContent("43 videos"));
    return within(list).getAllByRole("link");
}

/** The card with the artist's facts on the details page. */
async function findDetailsCard() {
    const debut = await screen.findByText("Debut", { selector: "dt" });
    return debut.closest('[data-slot="card"]') as HTMLElement;
}

describe("ArtistDetailPage layout", () => {
    // The artists page starts with a search, the artist page only with the breadcrumb.
    test.for([432, 1920])("starts tripleS at the same height as on the artists page at %i px, so nothing jumps", async (width, { worker }) => {
        await renderArtistPage(worker, width, [tripleS], "/artists");
        const onArtistsPage = (await screen.findByRole("link", { name: "Open tripleS" })).getBoundingClientRect();
        cleanup();

        await renderArtistPage(worker, width, [tripleS]);
        const onArtistPage = (await findSectionCards())[0].getBoundingClientRect();
        expect(onArtistPage.top).toBe(onArtistsPage.top);
    });

    // The phone and the desktop monitor the app is used on, and the smallest phone for overflow.
    test.for([
        { width: 320, columns: 1 },
        { width: 432, columns: 1 },
        { width: 1920, columns: 3 },
    ])("shows the cards of one height, $columns side by side at $width px, without horizontal scrolling", async ({ width, columns }, { worker }) => {
        await renderArtistPage(worker, width, withRelated);

        const boxes = (await findSectionCards()).map((card) => card.getBoundingClientRect());
        // The artist's card and the six sections.
        expect(boxes).toHaveLength(7);
        for (const box of boxes) {
            expect(Math.abs(box.height - boxes[0].height)).toBeLessThan(1);
        }
        expect(boxes.filter((box) => box.top === boxes[0].top)).toHaveLength(columns);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    test.for([320, 432, 1920])("shows the facts and keywords as wide cards below each other at %i px", async (width, { worker }) => {
        await renderArtistPage(worker, width, [tripleS], "/artists/triples/details");

        const facts = (await findDetailsCard()).getBoundingClientRect();
        const keywords = (await screen.findByRole("heading", { name: "Keywords" })).closest('[data-slot="card"]')!.getBoundingClientRect();
        expect(keywords.top).toBeGreaterThan(facts.bottom);
        expect(keywords.width).toBe(facts.width);
        const picture = screen.getByRole("img", { name: /tripleS/ }).getBoundingClientRect();
        const firstFact = screen.getByText("Rating", { selector: "dt" }).getBoundingClientRect();
        if (width === 320) {
            expect(firstFact.top).toBeGreaterThan(picture.bottom);
        } else {
            expect(firstFact.left).toBeGreaterThan(picture.right);
        }
        // Three rows are as high as the picture; on the desktop the next ones start a new column.
        const fourthFact = screen.getByText("Gender", { selector: "dt" }).getBoundingClientRect();
        if (width === 1920) {
            expect(fourthFact.top).toBe(firstFact.top);
            expect(fourthFact.left).toBeGreaterThan(firstFact.right);
        } else {
            expect(fourthFact.left).toBe(firstFact.left);
        }
        // Edit sits at the bottom right of the card.
        const edit = screen.getByRole("button", { name: "Edit artist" }).getBoundingClientRect();
        expect(facts.right - edit.right).toBeLessThan(20);
        expect(facts.bottom - edit.bottom).toBeLessThan(20);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // The longest counts must fit into a card of a 320px phone, and of 1024px, where three share a row.
    test.for([320, 1024])("keeps the picture, name and counts inside each card at %i px", async (width, { worker }) => {
        await renderArtistPage(worker, width);

        for (const card of await findSectionCards()) {
            const box = card.getBoundingClientRect();
            // The name and counts, and the artist's picture.
            for (const line of card.querySelectorAll('span, [data-slot="avatar"]')) {
                const lineBox = line.getBoundingClientRect();
                expect(lineBox.top).toBeGreaterThanOrEqual(box.top);
                expect(lineBox.bottom).toBeLessThanOrEqual(box.bottom);
                expect(lineBox.right).toBeLessThanOrEqual(box.right);
            }
        }
    });
});
