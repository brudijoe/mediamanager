// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Plus } from "lucide-react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { DetailBreadcrumb } from "./detail-breadcrumb";
import { pageContainerClassName } from "./page-container";
import { Toolbar } from "./toolbar";
import { ToolbarHeading } from "./toolbar-heading";
import { ToolbarSearch } from "./toolbar-search";

// A search on the left, the main action and "Filters" on the right.
function ToolbarWithSearch() {
    return (
        <Toolbar filters={<Button variant="outline">Filters</Button>} action={<Button>Add</Button>}>
            <ToolbarSearch label="Search" value="" onChange={() => {}} />
        </Toolbar>
    );
}

describe("Toolbar", () => {
    // The phone and the desktop monitor the app is used on.
    it.for([432, 1920])("puts the search left and the action right before the filters in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(<ToolbarWithSearch />);

        // The field around the input, which carries the border.
        const search = screen.getByRole("searchbox", { name: "Search" }).parentElement!.getBoundingClientRect();
        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(search.right).toBeLessThan(action.left);
        expect(action.right).toBeLessThan(filters.left);
        // As high as the search, so the row has one clean edge.
        expect(filters.height).toBe(search.height);
        expect(action.height).toBe(search.height);
        // One row: the buttons sit at the height of the search.
        expect(Math.abs(filters.top + filters.height / 2 - (search.top + search.height / 2))).toBeLessThan(1);
        // "Filters" closes the row on the right, like on pages without an action.
        expect(filters.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });

    // The longest heading of the pages with a search.
    it.for([320, 432])("fits the heading and the search on a phone of %i px", async (width) => {
        await page.viewport(width, 800);
        render(
            <div className={pageContainerClassName}>
                <Toolbar>
                    <ToolbarSearch
                        heading={<ToolbarHeading as="h1" title="Entertainment" count={48} />}
                        label="Search channels"
                        value=""
                        onChange={() => {}}
                    />
                </Toolbar>
            </div>,
        );

        const heading = screen.getByRole("heading", { name: "Entertainment 48" }).getBoundingClientRect();
        const search = screen.getByRole("searchbox", { name: "Search channels" }).parentElement!.getBoundingClientRect();
        expect(search.left).toBeGreaterThan(heading.right);
        // 16px: the padding of the page.
        expect(search.right).toBeLessThanOrEqual(width - 16);
    });

    // The widest button beside a breadcrumb: it once slipped into a row of its own by one pixel.
    it("keeps a breadcrumb and the widest action in one row on the Moto g75", async () => {
        await page.viewport(432, 800);
        render(
            <MemoryRouter>
                <div className={pageContainerClassName}>
                    <Toolbar action={<Button><Plus /> Add YouTube channel</Button>}>
                        <DetailBreadcrumb parents={[{ label: "Artists", to: "/artists" }, { label: "tripleS", to: "/artists/triples" }]} current="Channels" />
                    </Toolbar>
                </div>
            </MemoryRouter>,
        );

        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add YouTube channel" }).getBoundingClientRect();
        expect(action.left).toBeGreaterThan(breadcrumb.left);
        expect(action.top).toBe(breadcrumb.top);
    });

    it("keeps filters and action on the right when there is nothing on the left", async () => {
        await page.viewport(320, 640);
        render(<Toolbar filters={<Button variant="outline">Filters</Button>} action={<Button>Add</Button>} />);

        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(action.right).toBeLessThan(filters.left);
        expect(filters.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });
});
