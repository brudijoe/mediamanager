import { render as renderWithoutRouter, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { VideosPage } from "./videos-page";

// These tests are about the toolbar; the list has its own tests.
vi.mock("@/pages/link-list", () => ({ LinkList: () => null }));

// Only the status matters for the tab counts.
const links = vi.hoisted(() => [
    { id: 1, status: "watching" },
    { id: 2, status: "to-watch" },
    { id: 3, status: "to-watch" },
    { id: 4, status: "watched" },
]);

vi.mock("@/hooks/useLinks", () => ({
    useLinks: () => ({ data: links, isPending: false, isError: false }),
    useCreateLink: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
    useDeleteLink: () => ({}),
    useRefreshLinkMetadata: () => ({}),
    useUpdateLinkDetails: () => ({}),
}));

// The Keywords button is a link, so the page needs a router.
function render(ui: ReactNode) {
    return renderWithoutRouter(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("VideosPage", () => {
    it("shows the add button in the same row as the tabs, without a visible title", () => {
        render(<VideosPage />);

        const tabs = screen.getByRole("tablist", { name: "Video status filters" });
        const addButton = screen.getByRole("button", { name: "Add link" });
        const keywordsButton = screen.getByRole("link", { name: "Keywords" });
        expect(keywordsButton).toHaveAttribute("href", "/videos/keywords");
        // All live in the Toolbar row: the tablist directly, the actions in its action slot.
        expect(tabs.parentElement).toContainElement(addButton);
        expect(tabs.parentElement).toContainElement(keywordsButton);

        const heading = screen.getByRole("heading", { level: 1, name: "Videos" });
        expect(heading).toHaveClass("sr-only");
        expect(screen.queryByText("Save and organize YouTube videos")).not.toBeInTheDocument();
    });

    it("only offers the Watching and To-Watch tabs with their video counts", () => {
        render(<VideosPage />);

        // Watched videos live on the artist page, so they get no tab and are not counted.
        const tabNames = screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabNames).toEqual(["Watching 1", "To-Watch 2"]);
    });
});
