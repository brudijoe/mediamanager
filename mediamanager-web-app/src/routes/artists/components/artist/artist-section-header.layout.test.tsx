// Loads the real styles, so sizes and positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, test } from "vitest";
import { pageContainerClassName } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { artistSectionParents } from "./artist-breadcrumb";
import { ArtistSectionHeader } from "./artist-section-header";

async function renderHeader(width: number, withControls = true) {
    await page.viewport(width, 900);
    render(
        <div className={pageContainerClassName}>
            <MemoryRouter>
                <ArtistSectionHeader
                    parents={artistSectionParents("tripleS", "music")}
                    current="2023"
                    title="tripleS releases from 2023"
                    filters={withControls && <Button size="sm" variant="outline">Filters</Button>}
                    action={withControls && <Button size="sm">Import releases</Button>}
                />
            </MemoryRouter>
        </div>,
    );
    return {
        breadcrumb: screen.getByRole("navigation", { name: "breadcrumb" }).getBoundingClientRect(),
        header: screen.getByRole("navigation", { name: "breadcrumb" }).parentElement!.getBoundingClientRect(),
        filters: screen.queryByRole("button", { name: "Filters" })?.getBoundingClientRect(),
        action: screen.queryByRole("button", { name: "Import releases" })?.getBoundingClientRect(),
    };
}

describe("ArtistSectionHeader layout", () => {
    test("puts filters and action right of the breadcrumb on the 1920px desktop", async () => {
        const { breadcrumb, filters, action } = await renderHeader(1920);
        if (!filters || !action) throw new Error("controls missing");

        const breadcrumbMiddle = breadcrumb.top + breadcrumb.height / 2;
        expect(Math.abs(filters.top + filters.height / 2 - breadcrumbMiddle)).toBeLessThan(1);
        expect(filters.left).toBeGreaterThan(breadcrumb.right);
        // The action is the last item on the right.
        expect(action.left).toBeGreaterThan(filters.right);
    });

    test("moves filters and action below the breadcrumb when a 320px phone has no room", async () => {
        const { breadcrumb, filters, action } = await renderHeader(320);
        if (!filters || !action) throw new Error("controls missing");

        expect(filters.top).toBeGreaterThanOrEqual(breadcrumb.bottom);
        expect(action.top).toBe(filters.top);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });

    // As high as a search field, so pages with and without filters start their content at the same height.
    test.for([true, false])("keeps the row 32px high on the desktop (filters and action: %s)", async (withControls) => {
        const { header } = await renderHeader(1920, withControls);

        expect(header.height).toBe(32);
    });
});
