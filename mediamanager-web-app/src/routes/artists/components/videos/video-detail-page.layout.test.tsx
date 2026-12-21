// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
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

/** The boxes of the thumbnail and of the title and facts beside it. */
async function measure() {
    const facts = (await screen.findByText("Published", { selector: "dt" })).closest("dl")!;
    const text = facts.parentElement!;
    return {
        thumbnail: text.previousElementSibling!.getBoundingClientRect(),
        title: screen.getByRole("heading", { level: 1 }).getBoundingClientRect(),
        facts: facts.getBoundingClientRect(),
    };
}

// A 1×1 PNG: a highlight's stored picture, so it has its real size without the network.
const pngBytes = Uint8Array.from(atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
), (character) => character.charCodeAt(0));
const imagesHandler = http.get("/api/images/:kind/:file", () => new HttpResponse(pngBytes, { headers: { "Content-Type": "image/png" } }));

/** The fact rows of the video card, to find the card around them. */
async function findFacts() {
    return (await screen.findByText("Published", { selector: "dt" })).closest("dl")!;
}

describe("VideoDetailPage layout", () => {
    test("puts the title and facts beside the thumbnail, the title level with its top", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(1920, 1000);
        renderVideoPage();

        const { thumbnail, title, facts } = await measure();
        expect(title.left).toBeGreaterThan(thumbnail.right);
        expect(title.top).toBe(thumbnail.top);
        expect(facts.top).toBeGreaterThan(title.bottom);
    });

    test("starts the first highlight's picture level with the video's thumbnail", async ({ worker }) => {
        const highlight = {
            id: 1, videoId: 1, description: "Dance break", positionSeconds: 30, endSeconds: 45, rating: null,
            keywords: [], members: [], imageFile: "highlights/frame.png",
            createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
        };
        worker.use(
            imagesHandler,
            ...createVideoBackend([{ ...video, highlights: [highlight] }]).handlers,
            ...createKeywordBackend([]).handlers,
            artistsHandler([tripleS]),
        );
        await page.viewport(1920, 1000);
        renderVideoPage();

        const { thumbnail } = await measure();
        const list = screen.getByRole("list", { name: "Highlights" });
        const picture = list.querySelector("img")!;
        await expect.poll(() => picture.complete && picture.naturalWidth > 0).toBe(true);
        expect(picture.getBoundingClientRect().top).toBe(thumbnail.top);
        // The time, edit and delete sit on the picture, like status and actions on the thumbnail.
        const pictureBox = picture.getBoundingClientRect();
        const time = screen.getByRole("button", { name: "Open Dance break at 00:30–00:45 on YouTube" }).getBoundingClientRect();
        expect(time.bottom).toBeLessThanOrEqual(pictureBox.bottom);
        expect(time.top).toBeGreaterThan(pictureBox.top);
    });

    // Below lg: the highlights sit below the video, as wide as the page. A picture that wide would be
    // blurry and take most of the screen, so it keeps the video thumbnail's 320px with the text beside it.
    test("puts a highlight's text beside its 320px picture, like the video's, below 1024px", async ({ worker }) => {
        const highlight = {
            id: 1, videoId: 1, description: "Dance break", positionSeconds: 30, endSeconds: 45, rating: null,
            keywords: [], members: [], imageFile: "highlights/frame.png",
            createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
        };
        worker.use(
            imagesHandler,
            ...createVideoBackend([{ ...video, highlights: [highlight] }]).handlers,
            ...createKeywordBackend([]).handlers,
            artistsHandler([tripleS]),
        );
        await page.viewport(1000, 1000);
        renderVideoPage();

        const { thumbnail } = await measure();
        const list = screen.getByRole("list", { name: "Highlights" });
        const picture = list.querySelector("img")!.getBoundingClientRect();
        const title = screen.getByRole("heading", { level: 3, name: "Dance break" }).getBoundingClientRect();
        expect(picture.width).toBe(thumbnail.width);
        expect(title.left).toBeGreaterThan(picture.right);
        expect(title.top).toBe(picture.top);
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
    test("puts the title and facts below the full-width thumbnail on the 432px phone", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(432, 900);
        renderVideoPage();

        const { thumbnail, title, facts } = await measure();
        expect(title.top).toBeGreaterThanOrEqual(thumbnail.bottom);
        expect(title.left).toBe(thumbnail.left);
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
