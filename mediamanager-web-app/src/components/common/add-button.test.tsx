// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Toolbar } from "@/components/layout/toolbar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddButton } from "./add-button";

// Same row as on the videos page, with large counts to make the tabs wide.
function VideosToolbar() {
    return (
        <Tabs defaultValue="watching">
            <Toolbar action={<AddButton label="Add link" />}>
                <TabsList>
                    <TabsTrigger value="watching">
                        Watching <Badge variant="secondary">999</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="to-watch">
                        To-Watch <Badge variant="secondary">999</Badge>
                    </TabsTrigger>
                </TabsList>
            </Toolbar>
        </Tabs>
    );
}

describe("AddButton", () => {
    it("keeps its label for screen readers", () => {
        render(<AddButton label="Add link" />);

        expect(screen.getByRole("button", { name: "Add link" })).toBeInTheDocument();
    });

    it("shows only the icon on a phone and stays in the row of the tabs", async () => {
        await page.viewport(320, 640);
        render(<VideosToolbar />);

        const button = screen.getByRole("button", { name: "Add link" });
        const tabs = screen.getByRole("tablist");
        // Same vertical center means the button did not wrap below the tabs.
        const buttonBox = button.getBoundingClientRect();
        const tabsBox = tabs.getBoundingClientRect();
        expect(Math.abs(buttonBox.top + buttonBox.height / 2 - (tabsBox.top + tabsBox.height / 2))).toBeLessThan(2);
        // Square icon button, no visible text.
        expect(buttonBox.width).toBe(buttonBox.height);
        expect(buttonBox.right).toBeLessThanOrEqual(window.innerWidth);
    });

    it("shows the label on larger screens", async () => {
        await page.viewport(1280, 800);
        render(<AddButton label="Add link" />);

        const button = screen.getByRole("button", { name: "Add link" });
        expect(button.getBoundingClientRect().width).toBeGreaterThan(50);
    });
});
