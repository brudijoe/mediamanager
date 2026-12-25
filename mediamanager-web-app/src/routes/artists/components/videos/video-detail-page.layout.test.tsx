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

/** The boxes of the thumbnail and of the facts beside it. */
async function measure() {
    const facts = (await screen.findByText("Published", { selector: "dt" })).closest("dl")!;
    const text = facts.parentElement!;
    return {
        thumbnail: text.previousElementSibling!.getBoundingClientRect(),
        facts: facts.getBoundingClientRect(),
    };
}

/** The box of a label in the video's card, e.g. "Published". The first one: the highlights below have the same labels. */
function labelBox(label: string) {
    return screen.getAllByText(label, { selector: "dt" })[0].getBoundingClientRect();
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
    test("fills the room beside the thumbnail with facts, then continues in a second column", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(1920, 1000);
        renderVideoPage();

        const { thumbnail, facts } = await measure();
        expect(facts.left).toBeGreaterThan(thumbnail.right);
        expect(facts.top).toBe(thumbnail.top);
        expect(facts.height).toBeLessThanOrEqual(thumbnail.height);
        const description = labelBox("Description");
        // The sixth row is the last beside the thumbnail, the seventh starts the second column.
        expect(labelBox("Duration").left).toBe(description.left);
        const members = labelBox("Members");
        expect(members.top).toBe(description.top);
        expect(members.left).toBeGreaterThan(description.right);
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
        const description = screen.getByText("Dance break", { selector: "dd" }).getBoundingClientRect();
        expect(picture.width).toBe(thumbnail.width);
        expect(description.left).toBeGreaterThan(picture.right);
        expect(description.top).toBe(picture.top);
    });

    test("the video card keeps its height next to a long highlights column", async ({ worker }) => {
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
        await page.viewport(1920, 1000);
        renderVideoPage();

        const { thumbnail } = await measure();
        const factsElement = await findFacts();
        const card = factsElement.closest("[data-slot=card]")!.getBoundingClientRect();
        const list = screen.getByRole("list", { name: "Highlights" }).getBoundingClientRect();
        // The highlights reach further down; the card ends below its own content.
        expect(list.bottom).toBeGreaterThan(card.bottom);
        expect(card.bottom - thumbnail.bottom).toBeLessThan(40);
    });

    // The thumbnail takes the whole width of the phone, so the facts follow below it.
    test("puts the facts below the full-width thumbnail on the 432px phone", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(432, 900);
        renderVideoPage();

        const { thumbnail, facts } = await measure();
        expect(facts.top).toBeGreaterThanOrEqual(thumbnail.bottom);
        expect(facts.left).toBe(thumbnail.left);
        // One column: the second one follows below, with its labels in line.
        expect(labelBox("Members").top).toBeGreaterThan(labelBox("Duration").top);
        expect(labelBox("Members").left).toBe(labelBox("Duration").left);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    test.for([320, 1920])("a second click on the trash icon of a rewatch hits nothing at %ipx", async (width, { worker }) => {
        const rewatches = [{ id: 1, watchedAt: "2026-05-01T12:00:00.000Z" }];
        const backend = createVideoBackend([{ ...video, rewatches }]);
        worker.use(...backend.handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(width, 900);
        const { user } = renderVideoPage();

        await user.click(await screen.findByRole("button", { name: "Rewatch video" }));
        const trash = await screen.findByRole("button", { name: /^Delete rewatch/ });
        await Promise.all(document.getAnimations().map((animation) => animation.finished));
        const box = trash.getBoundingClientRect();
        await user.click(trash);
        // "Undo" sits left of it; the trash icon keeps its place, disabled.
        const undo = (await screen.findByRole("button", { name: "Undo delete" })).getBoundingClientRect();
        expect(undo.right).toBeLessThanOrEqual(box.left);
        expect(undo.top).toBe(box.top);

        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        expect(hit?.closest("[role=dialog]")).not.toBeNull();
        expect(hit?.closest("button, a")).toBeNull();
        await expect.poll(() => backend.videos[0].rewatches).toEqual([]);
    });

    // Status, copy link, rewatch, edit, and delete share the bar on the thumbnail, also on the smallest phone.
    test("keeps the controls on the thumbnail in one row on a 320px phone", async ({ worker }) => {
        worker.use(...createVideoBackend([video]).handlers, ...createKeywordBackend([]).handlers, artistsHandler([tripleS]));
        await page.viewport(320, 900);
        renderVideoPage();

        await findFacts();
        const status = screen.getByRole("combobox", { name: "Change status" }).getBoundingClientRect();
        const rewatchButton = screen.getByRole("button", { name: "Rewatch video" }).getBoundingClientRect();
        const edit = screen.getByRole("button", { name: "Edit video" }).getBoundingClientRect();
        const deleteButton = screen.getByRole("button", { name: "Delete video" }).getBoundingClientRect();
        expect(rewatchButton.top).toBe(status.top);
        expect(edit.top).toBe(status.top);
        expect(deleteButton.top).toBe(status.top);
        // Delete is the last control, right of edit.
        expect(deleteButton.left).toBeGreaterThan(edit.right);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
