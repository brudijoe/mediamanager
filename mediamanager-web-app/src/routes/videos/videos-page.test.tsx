import { screen } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect, vi } from "vitest";
import { testVideo } from "@/testing/video-fixtures";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { VideosPage } from "./videos-page";

// These tests are about the toolbar; the list has its own tests.
vi.mock("@/pages/video-list", () => ({ VideoList: () => null }));

// Only the status matters for the tab counts.
const videos = [
    { ...testVideo, id: 1, status: "watching" as const },
    { ...testVideo, id: 2, status: "to-watch" as const },
    { ...testVideo, id: 3, status: "to-watch" as const },
    { ...testVideo, id: 4, status: "watched" as const },
];

// Page components may render links, so the page needs a router.
function renderPage(worker: SetupWorker) {
    worker.use(...createVideoBackend(videos).handlers);
    return renderWithQueryClient(<MemoryRouter><VideosPage /></MemoryRouter>);
}

describe("VideosPage", () => {
    test("shows the add button in the same row as the tabs, without a visible title", async ({ worker }) => {
        renderPage(worker);

        const tabs = await screen.findByRole("tablist", { name: "Video status filters" });
        const addButton = screen.getByRole("button", { name: "Add link" });
        // Both live in the Toolbar row: the tablist directly, the action in its action slot.
        expect(tabs.parentElement).toContainElement(addButton);
        // Keywords moved to the header, so the row stays on one line on mobile.
        expect(screen.queryByRole("link", { name: "Keywords" })).not.toBeInTheDocument();

        const heading = screen.getByRole("heading", { level: 1, name: "Videos" });
        expect(heading).toHaveClass("sr-only");
        expect(screen.queryByText("Save and organize YouTube videos")).not.toBeInTheDocument();
    });

    test("only offers the Watching and To-Watch tabs with their video counts", async ({ worker }) => {
        renderPage(worker);

        // Watched videos live on the artist page, so they get no tab and are not counted.
        expect(await screen.findByRole("tab", { name: "To-Watch 2" })).toBeInTheDocument();
        const tabNames = screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabNames).toEqual(["Watching 1", "To-Watch 2"]);
    });
});
