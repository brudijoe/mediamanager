// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect } from "vitest";
import { artistsHandler, makeArtist, makeMember } from "@/testing/msw/artists";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import { ArtistDetailLayout } from "../artist/artist-detail-layout";
import { VideoDetailPage } from "./video-detail-page";

const tripleS = makeArtist({ id: 1, members: [makeMember({ id: 1, artistId: 1, name: "SooMin" })] });

const video = {
    ...testVideo,
    status: "watched" as const,
    rating: 9,
    description: "Funny dance practice",
    title: "Dance Practice",
    publishedAt: "2026-03-12",
    keywords: ["funny"],
    // The gray placeholder has the same size as the picture and needs no network.
    thumbnailUrl: null,
};

function renderVideoPage() {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={["/artists/triples/videos/2026/1"]}>
            <Routes>
                <Route path="/artists/:artistSlug" element={<ArtistDetailLayout />}>
                    <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

/** The boxes of the thumbnail and of the fact rows beside it. */
async function measure() {
    const facts = (await screen.findByText("Published", { selector: "dt" })).closest("dl")!;
    return {
        thumbnail: facts.previousElementSibling!.getBoundingClientRect(),
        facts: facts.getBoundingClientRect(),
    };
}

/** The fact rows of the video card, to find the card around them. */
async function findFacts() {
    return (await screen.findByText("Published", { selector: "dt" })).closest("dl")!;
}

describe("VideoDetailPage layout", () => {
    test("the thumbnail is a bit higher than the facts beside it, never lower", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(1920, 1000);
        renderVideoPage();

        const { thumbnail, facts } = await measure();
        expect(facts.left).toBeGreaterThan(thumbnail.right);
        // Room for the controls bar, but not so much that the facts look lost next to it.
        expect(thumbnail.height).toBeGreaterThanOrEqual(facts.height);
        expect(thumbnail.height - facts.height).toBeLessThan(32);
    });

    test("the video card keeps its height next to a long highlights column", async ({ worker }) => {
        await page.viewport(1920, 1000);
        const highlights = Array.from({ length: 6 }, (_, index) => ({
            id: index + 1,
            videoId: 1,
            description: `Highlight ${index + 1}`,
            positionSeconds: index * 10,
            endSeconds: null,
            rating: null,
            keywords: [],
            members: [],
            imageFile: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }));
        worker.use(
            ...createVideoBackend([{ ...video, highlights }]).handlers,
            ...createKeywordBackend([]).handlers,
            artistsHandler([tripleS]),
        );
        renderVideoPage();

        const factsElement = await findFacts();
        const facts = factsElement.getBoundingClientRect();
        const card = factsElement.closest("[data-slot=card]")!.getBoundingClientRect();
        const list = screen.getByRole("list", { name: "Highlights" }).getBoundingClientRect();
        // The highlights reach further down; the card ends below its own content.
        expect(list.bottom).toBeGreaterThan(card.bottom);
        expect(card.bottom - facts.bottom).toBeLessThan(40);
    });

    // The thumbnail takes the whole width of the phone, so the facts follow below it.
    test("puts the facts below the full-width thumbnail on the 450px phone", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(432, 900);
        renderVideoPage();

        const { thumbnail, facts } = await measure();
        expect(facts.top).toBeGreaterThanOrEqual(thumbnail.bottom);
        expect(facts.left).toBe(thumbnail.left);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // Status, copy link, edit, and delete share the bar on the thumbnail, also on the smallest phone.
    test("keeps the controls on the thumbnail in one row on a 320px phone", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(320, 900);
        renderVideoPage();

        await findFacts();
        const status = screen.getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit video" }).getBoundingClientRect();
        const deleteButton = screen.getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(edit.top).toBe(status.top);
        expect(deleteButton.top).toBe(status.top);
        // Delete is the last control, right of edit.
        expect(deleteButton.left).toBeGreaterThan(edit.right);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
