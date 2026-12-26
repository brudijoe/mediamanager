import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { ArtistWithMembersDto, MemberWithGroupsDto, OtherGroupDto } from "@/api/artists";
import { getRelatedArtists } from "./related-artists-data";
import { RelatedArtists } from "./related-artists";

function artist(
    id: number,
    name: string,
    debutDate: string | null,
    members: MemberWithGroupsDto[] = [],
    status: "active" | "disbanded" = "active",
): ArtistWithMembersDto {
    return {
        id,
        name,
        type: "group",
        gender: "female",
        status,
        debutDate,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        members,
        youtubeChannels: [],
        isMusicOnly: false,
        imageFile: null,
        contractEnd: null,
        videoCount: 0,
        releaseCount: 0,
        videoRating: null,
        musicRating: null,
    };
}

function member(name: string, otherGroups: OtherGroupDto[]): MemberWithGroupsDto {
    return {
        id: name.length,
        artistId: 1,
        idolId: null,
        name,
        status: "active",
        aliases: [],
        imageSourceUrl: null,
        imageFile: null,
        imageFocusX: 50,
        imageFocusY: 25,
        otherGroups,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

function group(artistId: number, artistName: string): OtherGroupDto {
    return { artistId, artistName, memberName: "x", isPast: false };
}

const artms = artist(2, "ARTMS", "2024-05-31");
const loossemble = artist(3, "Loossemble", "2023-09-15", [], "disbanded");
const chuu = artist(4, "CHUU", null);
const loona = artist(1, "LOONA", "2018-08-19", [
    member("HeeJin", [group(2, "ARTMS")]),
    member("Kim Lip", [group(2, "ARTMS")]),
    member("ViVi", [group(3, "Loossemble")]),
    member("Chuu", [group(4, "CHUU")]),
    member("Yves", []),
]);
const allArtists = [loona, artms, loossemble, chuu];

describe("getRelatedArtists", () => {
    it("groups shared members per artist, oldest debut first and unknown dates last", () => {
        const related = getRelatedArtists(loona, allArtists);

        expect(related.map((item) => item.artist.name)).toEqual(["Loossemble", "ARTMS", "CHUU"]);
        expect(related[1].sharedMemberNames).toEqual(["HeeJin", "Kim Lip"]);
    });
});

describe("RelatedArtists", () => {
    it("shows the debut year, a link to the artist and the shared members", () => {
        render(
            <MemoryRouter>
                <RelatedArtists artist={loona} allArtists={allArtists} />
            </MemoryRouter>,
        );

        const link = screen.getByRole("link", { name: /ARTMS/ });
        expect(link).toHaveAttribute("href", "/artists/artms");
        expect(link).toHaveTextContent("2024");
        expect(link).toHaveTextContent("HeeJin, Kim Lip");
        expect(within(screen.getByRole("link", { name: /Loossemble/ })).getByText("Disbanded")).toBeInTheDocument();
    });

    it("shows an empty state without related artists", () => {
        render(
            <MemoryRouter>
                <RelatedArtists artist={artms} allArtists={allArtists} />
            </MemoryRouter>,
        );

        expect(screen.getByText("No related artists")).toBeInTheDocument();
    });
});
