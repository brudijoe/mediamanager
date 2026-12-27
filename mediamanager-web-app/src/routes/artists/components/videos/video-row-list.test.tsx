import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { testVideo } from "@/testing/video-fixtures";
import type { VideoDto } from "@/types/types";
import { VideoRowList } from "./video-row-list";

function makeVideo(id: number, title: string, overrides: Partial<VideoDto> = {}): VideoDto {
    return { ...testVideo, id, title, description: null, publishedAt: `2026-01-0${id}`, rating: null, ...overrides };
}

function renderList(videos: VideoDto[]) {
    render(<MemoryRouter><VideoRowList label="Videos" artistName="tripleS" videos={videos} /></MemoryRouter>);
}

function linkTitles(container: HTMLElement) {
    return within(container).getAllByRole("link").map((link) => /EP\d|Dance|Song/.exec(link.textContent ?? "")?.[0]);
}

describe("VideoRowList", () => {
    it("keeps related videos together, oldest first, where the best rated of them stands", () => {
        renderList([
            makeVideo(1, "Office EP1", { rating: 6, groupVideoIds: [1, 3] }),
            makeVideo(2, "Dance", { rating: 8 }),
            makeVideo(3, "Office EP2", { rating: 9, groupVideoIds: [1, 3] }),
            makeVideo(4, "Song", { rating: 10 }),
        ]);

        expect(linkTitles(screen.getByRole("list", { name: "Videos" }))).toEqual(["Song", "EP1", "EP2", "Dance"]);
        expect(linkTitles(screen.getByRole("list", { name: "2 related videos" }))).toEqual(["EP1", "EP2"]);
    });

    it("says how many related videos there are when they are not in the list", () => {
        renderList([makeVideo(1, "Office EP1", { groupVideoIds: [1, 8, 9] }), makeVideo(2, "Dance")]);

        expect(screen.getByRole("link", { name: /Office EP1.*2 related videos/ })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Dance/ })).not.toHaveTextContent("related");
        expect(screen.getAllByRole("list")).toHaveLength(1);
    });
});
