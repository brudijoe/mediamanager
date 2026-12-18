// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { Toolbar } from "./toolbar";

// Like the artists page: a search on the left, "Filters" and the main action on the right.
function ToolbarWithSearch() {
    return (
        <Toolbar filters={<Button size="sm">Filters</Button>} action={<Button size="sm">Add</Button>}>
            <div className="min-w-0 flex-1">
                <InputGroup>
                    <InputGroupInput type="search" aria-label="Search" />
                </InputGroup>
            </div>
        </Toolbar>
    );
}

describe("Toolbar", () => {
    // The phone and the desktop monitor the app is used on.
    it.for([432, 1920])("puts the search left and the filters right before the action in one row at %i px", async (width) => {
        await page.viewport(width, 800);
        render(<ToolbarWithSearch />);

        const search = screen.getByRole("searchbox", { name: "Search" }).getBoundingClientRect();
        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(search.right).toBeLessThan(filters.left);
        expect(filters.right).toBeLessThan(action.left);
        // One row: the buttons sit at the height of the search.
        expect(Math.abs(filters.top + filters.height / 2 - (search.top + search.height / 2))).toBeLessThan(1);
        // The action closes the row on the right.
        expect(action.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });

    it("keeps filters and action on the right when there is nothing on the left", async () => {
        await page.viewport(320, 640);
        render(<Toolbar filters={<Button size="sm">Filters</Button>} action={<Button size="sm">Add</Button>} />);

        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(filters.right).toBeLessThan(action.left);
        expect(action.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });
});
