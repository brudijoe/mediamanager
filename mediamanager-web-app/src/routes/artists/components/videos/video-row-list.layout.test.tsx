// Loads the real styles, so positions can be measured in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { expect, it } from "vitest";
import { Card } from "@/components/ui/card";
import { testVideo } from "@/testing/video-fixtures";
import { VideoRowList } from "./video-row-list";

it.each([432, 1920])("keeps the ratings of framed and other videos below each other at %ipx", async (width) => {
    await page.viewport(width, 900);
    const video = { ...testVideo, description: null, thumbnailUrl: null };
    render(
        <MemoryRouter>
            <Card className="p-2">
                <VideoRowList
                    label="Videos"
                    artistName="tripleS"
                    videos={[
                        { ...video, id: 1, rating: 10 },
                        { ...video, id: 2, rating: 9, groupVideoIds: [2, 3] },
                        { ...video, id: 3, rating: 8, groupVideoIds: [2, 3] },
                        { ...video, id: 4, rating: 7 },
                    ]}
                />
            </Card>
        </MemoryRouter>,
    );

    const lefts = screen.getAllByLabelText(/^Video rating/).map((badge) => badge.getBoundingClientRect().left);
    expect(lefts).toHaveLength(4);
    expect(new Set(lefts).size).toBe(1);
});
