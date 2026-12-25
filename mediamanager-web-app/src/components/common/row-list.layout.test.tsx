// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { CollapsibleBox } from "./collapsible-box";
import { RatingBadge } from "./rating-badge";
import { LinkRow, RowList } from "./row-list";

const picture = <div className="h-11 w-20 shrink-0" />;

describe("RowList in a CollapsibleBox", () => {
    // Smallest phone, the phone and the desktop the app is made for.
    it.each([320, 432, 1920])("lines up ratings and box title without horizontal scrolling at %i px", async (width) => {
        await page.viewport(width, 900);
        render(
            <MemoryRouter>
                <CollapsibleBox title="All videos" meta="2 videos" label="All videos (2)" open onOpenChange={() => {}}>
                    <RowList label="Videos">
                        <LinkRow to="/1" picture={picture} title="Short" meta={[<RatingBadge kind="videos" key="rating" rating={10} />, "2 members"]} />
                        <LinkRow
                            to="/2"
                            picture={picture}
                            title="A much longer title that wraps on a phone"
                            meta={[<RatingBadge kind="videos" key="rating" rating={7.25} />, "09:25–09:50", "The name of a video that is long enough to wrap as well"]}
                        />
                    </RowList>
                </CollapsibleBox>
            </MemoryRouter>,
        );

        const first = screen.getByLabelText("Video rating 10").getBoundingClientRect();
        const second = screen.getByLabelText("Video rating 7.25").getBoundingClientRect();
        expect(first.left).toBe(second.left);

        // The picture is the first thing in a row: it starts where the box's title starts.
        const title = screen.getByText("All videos").getBoundingClientRect();
        const rowPicture = screen.getByRole("link", { name: /Short/ }).firstElementChild!.getBoundingClientRect();
        expect(rowPicture.left).toBeCloseTo(title.left, 0);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    });
});
