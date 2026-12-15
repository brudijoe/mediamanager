// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toolbar } from "./toolbar";

function ToolbarWithTabs() {
    return (
        <Tabs defaultValue="one">
            <Toolbar filters={<Button size="sm">Filters</Button>} action={<Button size="sm">Add</Button>}>
                <TabsList>
                    <TabsTrigger value="one">One</TabsTrigger>
                    <TabsTrigger value="two">Two</TabsTrigger>
                </TabsList>
            </Toolbar>
        </Tabs>
    );
}

describe("Toolbar", () => {
    it("puts the tabs left and the filters right before the action", async () => {
        await page.viewport(1024, 800);
        render(<ToolbarWithTabs />);

        const tabs = screen.getByRole("tablist").getBoundingClientRect();
        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(tabs.right).toBeLessThan(filters.left);
        expect(filters.right).toBeLessThan(action.left);
        // The action closes the row on the right.
        expect(action.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });

    it("keeps filters and action on the right when there are no tabs", async () => {
        await page.viewport(320, 640);
        render(<Toolbar filters={<Button size="sm">Filters</Button>} action={<Button size="sm">Add</Button>} />);

        const filters = screen.getByRole("button", { name: "Filters" }).getBoundingClientRect();
        const action = screen.getByRole("button", { name: "Add" }).getBoundingClientRect();
        expect(filters.right).toBeLessThan(action.left);
        expect(action.right).toBeCloseTo(document.body.getBoundingClientRect().right, 0);
    });
});
