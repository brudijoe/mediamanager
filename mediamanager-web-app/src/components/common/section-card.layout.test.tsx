// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { Video } from "lucide-react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { expect, test } from "vitest";
import { RatingBadge } from "./rating-badge";
import { SectionCard, SectionCardGrid } from "./section-card";

test("is equally high with and without badges on a phone", async () => {
    await page.viewport(432, 900);
    render(
        <MemoryRouter>
            <SectionCardGrid label="Sections">
                <SectionCard icon={Video} label="Videos" meta="44 videos" to="/videos">
                    <RatingBadge kind="videos" rating={7.8} />
                </SectionCard>
                <SectionCard icon={Video} label="Highlights" meta="32 highlights" to="/highlights" />
            </SectionCardGrid>
        </MemoryRouter>,
    );
    await document.fonts.ready;

    const heights = screen.getAllByRole("link").map((card) => card.getBoundingClientRect().height);
    expect(Math.abs(heights[0] - heights[1])).toBeLessThan(1);
});
