import { screen } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect, vi } from "vitest";
import { testVideo } from "@/testing/video-fixtures";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { VideosPage } from "./videos-page";

// These tests are about the page frame; the board has its own tests.
vi.mock("./components/video-board", () => ({ VideoBoard: () => null }));

// Page components may render links, so the page needs a router.
function renderPage(worker: SetupWorker) {
    worker.use(...createVideoBackend([testVideo]).handlers);
    return renderWithQueryClient(<MemoryRouter><VideosPage /></MemoryRouter>);
}

describe("VideosPage", () => {
    test("shows neither tabs nor a visible title", async ({ worker }) => {
        renderPage(worker);

        // Watching and To-Watch are shown side by side, so there is nothing to switch.
        expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
        // Keywords moved to the header, so the row stays on one line on mobile.
        expect(screen.queryByRole("link", { name: "Keywords" })).not.toBeInTheDocument();

        const heading = await screen.findByRole("heading", { level: 1, name: "Videos" });
        expect(heading).toHaveClass("sr-only");
        expect(screen.queryByText("Save and organize YouTube videos")).not.toBeInTheDocument();
    });
});
