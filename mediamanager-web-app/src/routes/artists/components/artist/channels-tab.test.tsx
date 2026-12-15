import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { makeArtist, makeChannel } from "@/testing/msw/artists";
import { storedImagesHandler } from "@/testing/msw/images";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ChannelsTab } from "./channels-tab";

const encodedUrl = "https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0/videos";
const readableUrl = "https://www.youtube.com/@13년차신인김채연/videos";

function renderTab(artist: ArtistWithMembersDto) {
    return renderWithQueryClient(
        <MemoryRouter>
            <ChannelsTab artist={artist} />
        </MemoryRouter>,
    );
}

describe("ChannelsTab", () => {
    test("links each channel to its page and shows a readable URL", () => {
        renderTab(makeArtist({
            name: "Kim Chaeyeon",
            youtubeChannels: [makeChannel({ id: 8, name: "13년 차 신인 김채연 KimChaeYeon", url: encodedUrl })],
        }));

        const link = screen.getByRole("link", { name: /KimChaeYeon/ });
        expect(link).toHaveAttribute("href", "/artists/kim-chaeyeon/channels/8");
        expect(link).toHaveTextContent(readableUrl);
    });

    test("shows the channel picture, or a placeholder when there is none", async ({ worker }) => {
        worker.use(storedImagesHandler);
        renderTab(makeArtist({
            youtubeChannels: [
                makeChannel({ id: 1, name: "tripleS official", imageFile: "channels/triples.jpg" }),
                makeChannel({ id: 2, name: "tripleS archive", imageFile: null }),
            ],
        }));

        const list = screen.getByRole("list", { name: "tripleS channels" });
        expect(await within(list).findByRole("img", { name: "Picture of tripleS official" }))
            .toHaveAttribute("src", "/api/images/channels/triples.jpg");
        expect(within(list).getByRole("img", { name: "No picture for tripleS archive" })).toBeInTheDocument();
    });

    test("shows an empty state without channels", () => {
        renderTab(makeArtist());
        expect(screen.getByText("No YouTube channels yet")).toBeInTheDocument();
    });
});
