import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect } from "vitest";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { test } from "@/testing/msw/test";
import { createVideoBackend } from "@/testing/msw/videos";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto, VideoHighlightDto } from "@/types/types";
import { KeywordPage } from "./keyword-page";
import { KeywordsPage } from "./keywords-page";

const highlight: VideoHighlightDto = {
    id: 10,
    videoId: 2,
    description: "Slow motion",
    positionSeconds: 65,
    endSeconds: null,
    rating: null,
    keywords: ["dramatic"],
    members: [],
    imageFile: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

const base: VideoDto = { ...testVideo, status: "watched", publishedAt: "2026-03-12", thumbnailUrl: null, highlights: [], keywords: [] };
const videos: VideoDto[] = [
    { ...base, id: 1, artistId: 1, artistName: "tripleS", description: "Movie night", keywords: ["dramatic"] },
    // The keyword is only on its highlight, which counts for the video, too.
    { ...base, id: 2, artistId: 2, artistName: "LE SSERAFIM", description: "Relay dance", highlights: [highlight] },
    // The word in a description is no keyword.
    { ...base, id: 3, artistId: 1, artistName: "tripleS", description: "A dramatic day", keywords: ["funny"] },
    { ...base, id: 4, status: "to_watch" as VideoDto["status"], artistId: null, artistName: null, description: "Unknown artist", keywords: ["cool"] },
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
                <Route path="/keywords" element={<KeywordsPage />} />
                <Route path="/keywords/:keyword" element={<KeywordPage />} />
            </Routes>
        </MemoryRouter>,
    );
}

describe("KeywordPage", () => {
    test("opens from the table with every video and highlight that uses the keyword, naming their artists", async ({ worker }) => {
        const { user } = renderAt(worker, "/keywords");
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
        expect(within(breadcrumb).getByRole("link", { name: "Keywords" })).toHaveAttribute("href", "/keywords");
        expect(screen.getByRole("heading", { level: 1, name: "dramatic" })).toHaveClass("sr-only");
    });

    test("leads to the Videos page for a video without an artist, which has no page of its own", async ({ worker }) => {
        renderAt(worker, "/keywords/cool");

        const list = await screen.findByRole("list", { name: "Videos with cool" });
        expect(within(list).getByRole("link")).toHaveAttribute("href", "/videos");
        expect(screen.getByText("No highlight uses this keyword")).toBeInTheDocument();
    });

    test("says when nothing uses the keyword", async ({ worker }) => {
        renderAt(worker, "/keywords/dance%20break");

        expect(await screen.findByText("No video or highlight uses this keyword")).toBeInTheDocument();
    });

    test("says when there is no such keyword", async ({ worker }) => {
        const { queryClient } = renderAt(worker, "/keywords/typo");

        expect(await screen.findByText("Keyword not found")).toBeInTheDocument();
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    });
});
