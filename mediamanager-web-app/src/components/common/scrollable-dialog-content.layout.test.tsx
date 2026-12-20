// Real Tailwind styles, so the tests can measure the layout.
import "@/index.css";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { Dialog } from "@/components/ui/dialog";
import { ScrollableDialogContent } from "./scrollable-dialog-content";

describe("ScrollableDialogContent layout", () => {
    afterEach(async () => {
        // Back to the default size of the test browser, so later tests are not affected.
        await page.viewport(414, 896);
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
