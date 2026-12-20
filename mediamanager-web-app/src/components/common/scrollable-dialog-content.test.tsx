import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "@/components/ui/dialog";
import { ScrollableDialogContent } from "./scrollable-dialog-content";

describe("ScrollableDialogContent", () => {
    it("shows title, description, body, and footer", () => {
        render(
            <Dialog open>
                <ScrollableDialogContent
                    title="Edit album"
                    description="Long albums scroll."
                    footer={<button type="button">Cancel</button>}
                >
                    <p>Track list</p>
                </ScrollableDialogContent>
            </Dialog>,
        );

        const dialog = screen.getByRole("dialog", { name: "Edit album" });
        expect(dialog).toHaveAccessibleDescription("Long albums scroll.");
        expect(screen.getByText("Track list")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
        // Without onSubmit there is nothing to submit, so no form.
        expect(dialog.querySelector("form")).toBeNull();
    });

    it("submits the form with the footer button when onSubmit is set", async () => {
        const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
        render(
            <Dialog open>
                <ScrollableDialogContent
                    title="Add highlight"
                    description="Save a moment."
                    onSubmit={onSubmit}
                    footer={<button type="submit">Add highlight</button>}
                >
                    <input aria-label="Description" />
                </ScrollableDialogContent>
            </Dialog>,
        );

        await userEvent.click(screen.getByRole("button", { name: "Add highlight" }));

        expect(onSubmit).toHaveBeenCalledOnce();
    });
});
