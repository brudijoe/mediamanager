// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { DetailBreadcrumb } from "./detail-breadcrumb";

describe("DetailBreadcrumb", () => {
    it("wraps a long trail on the smallest phone and keeps the action on screen", async () => {
        await page.viewport(320, 640);
        render(
            <MemoryRouter>
                <DetailBreadcrumb
                    parents={[
                        { label: "Artists", to: "/artists" },
                        { label: "Girls' Generation", to: "/artists/girls-generation" },
                        { label: "Music", to: "/artists/girls-generation?tab=music" },
                    ]}
                    current="The 1st Mini Album: Gee (Special Edition)"
                    action={<Button size="sm">Edit album</Button>}
                />
            </MemoryRouter>,
        );

        const action = screen.getByRole("button", { name: "Edit album" }).getBoundingClientRect();
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" }).getBoundingClientRect();
        expect(action.right).toBeLessThanOrEqual(window.innerWidth);
        expect(breadcrumb.right).toBeLessThanOrEqual(action.left);
        // No horizontal scrolling.
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
