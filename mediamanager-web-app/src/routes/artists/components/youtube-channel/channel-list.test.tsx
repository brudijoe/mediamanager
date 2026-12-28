import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { makeArtist, makeChannel } from "@/testing/msw/artists";
import { storedImagesHandler } from "@/testing/msw/images";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ChannelList } from "./channel-list";

function renderTab(artist: ArtistWithMembersDto) {
    return renderWithQueryClient(
        <MemoryRouter>
            <ChannelList artist={artist} channels={artist.youtubeChannels} listLabel={`${artist.name} channels`} />
        </MemoryRouter>,
    );
}

describe("ChannelList", () => {
    test("links each channel to its page and leaves the URL to that page", () => {
        renderTab(makeArtist({
            name: "Kim Chaeyeon",
            youtubeChannels: [makeChannel({ id: 8, name: "13년 차 신인 김채연 KimChaeYeon", type: "member" })],
        }));

        const link = screen.getByRole("link", { name: /KimChaeYeon/ });
        expect(link).toHaveAttribute("href", encodeURI("/artists/kim-chaeyeon/channels/13년-차-신인-김채연-kimchaeyeon"));
        expect(link).toHaveTextContent("Member");
        expect(link).not.toHaveTextContent("Type:");
        expect(link).not.toHaveTextContent("youtube.com");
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

    test("lists the official channel first and names each type", () => {
        renderTab(makeArtist({
            youtubeChannels: [
                makeChannel({ id: 1, name: "MangoNim", type: "fan" }),
                makeChannel({ id: 2, name: "KimChaeYeon", type: "member" }),
                makeChannel({ id: 3, name: "tripleS official", type: "official" }),
            ],
        }));

        const links = within(screen.getByRole("list", { name: "tripleS channels" })).getAllByRole("link");
        expect(links.map((link) => link.textContent)).toEqual([
            "tripleS officialOfficial",
            "KimChaeYeonMember",
            "MangoNimFan",
        ]);
    });

    test("shows an empty state without channels", () => {
        renderTab(makeArtist());
        expect(screen.getByText("No YouTube channels yet")).toBeInTheDocument();
    });
});
