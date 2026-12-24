import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect } from "vitest";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { makeHighlight, testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { OldKeywordRedirect } from "./old-keyword-redirect";
import { TagGroupPage } from "./tag-group-page";
import { TagPage } from "./tag-page";

const highlight = makeHighlight({ id: 10, videoId: 2, description: "Slow motion", keywords: ["dramatic"] });

const base: VideoDto = { ...testVideo, status: "watched", publishedAt: "2026-03-12", thumbnailUrl: null, highlights: [], keywords: [] };
const videos: VideoDto[] = [
    { ...base, id: 1, artistId: 1, artistName: "tripleS", description: "Movie night", keywords: ["dramatic"] },
    // The keyword is only on its highlight, which counts for the video, too.
    { ...base, id: 2, artistId: 2, artistName: "LE SSERAFIM", description: "Relay dance", highlights: [highlight] },
    // The word in a description is no keyword.
    { ...base, id: 3, artistId: 1, artistName: "tripleS", description: "A dramatic day", keywords: ["funny"] },
    { ...base, id: 4, status: "to-watch", artistId: null, artistName: null, description: "Unknown artist", keywords: ["cool"] },
];

function renderAt(worker: SetupWorker, path: string) {
    worker.use(
        ...createVideoBackend(videos).handlers,
        ...createKeywordBackend([
            { id: 1, name: "dramatic", groups: ["artists" as const], videoCount: 2, highlightCount: 1 },
            { id: 2, name: "cool", groups: ["artists" as const], videoCount: 1, highlightCount: 0 },
            { id: 3, name: "dance break", groups: ["artists" as const], videoCount: 0, highlightCount: 0 },
        ]).handlers,
    );
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/tags/:group" element={<TagGroupPage />} />
                <Route path="/tags/:group/:tag" element={<TagPage />} />
                <Route path="/keywords/:keyword" element={<OldKeywordRedirect />} />
            </Routes>
        </MemoryRouter>,
    );
}

describe("TagPage", () => {
    test("opens from the table with every video and highlight that uses the keyword, naming their artists", async ({ worker }) => {
        const { user } = renderAt(worker, "/tags/keywords");
        await user.click(await screen.findByRole("link", { name: "dramatic" }));

        const videoList = await screen.findByRole("list", { name: "Videos with dramatic" });
        const videoLinks = within(videoList).getAllByRole("link");
        expect(videoLinks.map((link) => link.getAttribute("href"))).toEqual([
            "/artists/triples/videos/2026/1",
            "/artists/le-sserafim/videos/2026/2",
        ]);
        expect(videoLinks[0]).toHaveTextContent("tripleS");
        expect(videoLinks[1]).toHaveTextContent("LE SSERAFIM");
        expect(screen.getByRole("heading", { level: 2, name: "Videos 2" })).toBeInTheDocument();

        const highlightLink = within(screen.getByRole("list", { name: "Highlights with dramatic" })).getByRole("link");
        expect(highlightLink).toHaveAttribute("href", "/artists/le-sserafim/videos/2026/2");
        expect(highlightLink).toHaveTextContent("Slow motion");
        expect(highlightLink).toHaveTextContent("LE SSERAFIM");

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Keywords" })).toHaveAttribute("href", "/tags/keywords");
        expect(within(breadcrumb).getByRole("link", { name: "Tags" })).toHaveAttribute("href", "/tags");
        expect(screen.getByRole("heading", { level: 1, name: "dramatic" })).toHaveClass("sr-only");
    });

    test("leads to the Videos page for a video without an artist, which has no page of its own", async ({ worker }) => {
        renderAt(worker, "/tags/keywords/cool");

        const list = await screen.findByRole("list", { name: "Videos with cool" });
        expect(within(list).getByRole("link")).toHaveAttribute("href", "/videos");
        expect(screen.getByText("No highlight uses this keyword")).toBeInTheDocument();
    });

    test("says when nothing uses the keyword", async ({ worker }) => {
        renderAt(worker, "/tags/keywords/dance%20break");

        expect(await screen.findByText("No video or highlight uses this keyword")).toBeInTheDocument();
    });

    test("says when there is no such keyword", async ({ worker }) => {
        const { queryClient } = renderAt(worker, "/tags/keywords/typo");

        expect(await screen.findByText("Keyword not found")).toBeInTheDocument();
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    });

    test("does not find a keyword among the topics", async ({ worker }) => {
        renderAt(worker, "/tags/topics/cool");

        expect(await screen.findByText("Topic not found")).toBeInTheDocument();
    });

    test("leads an old keyword link to the tag", async ({ worker }) => {
        renderAt(worker, "/keywords/cool");

        expect(await screen.findByRole("list", { name: "Videos with cool" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Keywords" })).toHaveAttribute("href", "/tags/keywords");
    });
});
