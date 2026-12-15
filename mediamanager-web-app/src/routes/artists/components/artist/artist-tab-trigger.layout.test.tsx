// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { Music, Network, Tv, Users, Video } from "lucide-react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { ArtistTabTrigger } from "./artist-tab-trigger";

// Same list classes as on the artist page.
function ArtistTabs() {
    return (
        <Tabs defaultValue="videos">
            <TabsList className="flex-wrap group-data-horizontal/tabs:h-auto">
                <ArtistTabTrigger value="videos" icon={Video} label="Videos" count={143} />
                <ArtistTabTrigger value="music" icon={Music} label="Music" count={14} />
                <ArtistTabTrigger value="channels" icon={Tv} label="Channels" count={3} />
                <ArtistTabTrigger value="members" icon={Users} label="Members" count={24} />
                <ArtistTabTrigger value="related" icon={Network} label="Related" count={2} />
            </TabsList>
        </Tabs>
    );
}

describe("ArtistTabTrigger", () => {
    it("fits all tabs with their counts on the smallest phone", async () => {
        await page.viewport(320, 640);
        render(<ArtistTabs />);

        const tabList = screen.getByRole("tablist");
        expect(tabList.scrollWidth).toBeLessThanOrEqual(tabList.clientWidth);
        expect(tabList.getBoundingClientRect().right).toBeLessThanOrEqual(document.body.getBoundingClientRect().right);
        // The name is still read out, only hidden visually.
        expect(screen.getByRole("tab", { name: "Videos 143" })).toBeVisible();
        expect(screen.getByText("Videos")).toHaveClass("sr-only");
    });

    it("shows the names in one row from 640px", async () => {
        await page.viewport(640, 800);
        render(<ArtistTabs />);

        const tabs = screen.getAllByRole("tab");
        const firstTop = tabs[0].getBoundingClientRect().top;
        for (const tab of tabs) {
            expect(tab.getBoundingClientRect().top).toBeCloseTo(firstTop, 0);
        }
        expect(screen.getByText("Videos").getBoundingClientRect().width).toBeGreaterThan(1);
    });
});
