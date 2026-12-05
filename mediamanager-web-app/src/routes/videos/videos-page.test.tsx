import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VideosPage } from "./videos-page";

vi.mock("@/hooks/useLinks", () => ({
    useLinks: () => ({ data: [], isPending: false, isError: false }),
    useCreateLink: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
    useDeleteLink: () => ({}),
    useRefreshLinkMetadata: () => ({}),
    useUpdateLinkDetails: () => ({}),
}));

describe("VideosPage", () => {
    it("shows the add button in the same row as the tabs, without a visible title", () => {
        render(<VideosPage />);

        const tabs = screen.getByRole("tablist", { name: "Video status filters" });
        const addButton = screen.getByRole("button", { name: "Add link" });
        // Both live in the Toolbar row: the tablist directly, the button in its action slot.
        expect(addButton.parentElement?.parentElement).toBe(tabs.parentElement);

        const heading = screen.getByRole("heading", { level: 1, name: "Videos" });
        expect(heading).toHaveClass("sr-only");
        expect(screen.queryByText("Save and organize YouTube videos")).not.toBeInTheDocument();
    });
});
