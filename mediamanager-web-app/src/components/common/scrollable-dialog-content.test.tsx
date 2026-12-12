// Real Tailwind styles, so the alignment test can measure the layout.
import "@/index.css";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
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

    it("lines up the body with the footer on the right, despite the room for the scrollbar", () => {
        render(
            <Dialog open>
                <ScrollableDialogContent
                    title="Edit video details"
                    description="Long form."
                    footer={<button type="button">Save details</button>}
                >
                    <div data-testid="field" className="h-[200vh]" />
                </ScrollableDialogContent>
            </Dialog>,
        );

        const fieldRight = screen.getByTestId("field").getBoundingClientRect().right;
        const buttonRight = screen.getByRole("button", { name: "Save details" }).getBoundingClientRect().right;

        expect(Math.abs(fieldRight - buttonRight)).toBeLessThan(1);
    });

    it("uses the wide size for lists", async () => {
        await page.viewport(1280, 800);
        render(
            <Dialog open>
                <ScrollableDialogContent title="Import releases" description="Pick releases." footer={null} size="4xl">
                    <p>Releases</p>
                </ScrollableDialogContent>
            </Dialog>,
        );

        // 4xl = 56rem = 896px, much wider than the 384px default dialog.
        // waitFor: the open animation starts the dialog at 95% of its size.
        await waitFor(() => expect(screen.getByRole("dialog").getBoundingClientRect().width).toBe(896));
    });
});
