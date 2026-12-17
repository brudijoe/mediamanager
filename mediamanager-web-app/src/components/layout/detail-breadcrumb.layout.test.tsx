// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { DetailBreadcrumb } from "./detail-breadcrumb";

describe("DetailBreadcrumb", () => {
    it("wraps a long trail on the smallest phone instead of widening the page", async () => {
        await page.viewport(320, 640);
        render(
            <MemoryRouter>
                <DetailBreadcrumb
                    parents={[
                        { label: "Artists", to: "/artists" },
                        { label: "Girls' Generation", to: "/artists/girls-generation" },
                        { label: "Music", to: "/artists/girls-generation/music" },
                        { label: "2009", to: "/artists/girls-generation/music/2009" },
                    ]}
                    current="The 1st Mini Album: Gee (Special Edition)"
                />
            </MemoryRouter>,
        );

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" }).getBoundingClientRect();
        expect(breadcrumb.right).toBeLessThanOrEqual(window.innerWidth);
        // No horizontal scrolling.
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
