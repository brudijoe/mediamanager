import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { MemberWithGroupsDto, OtherGroupDto } from "@/api/artists";
import { makeArtist, makeMember } from "@/testing/msw/artists";
import { MemberList } from "./member-list";
import { OtherGroups } from "./other-groups";

function group(artistName: string, overrides: Partial<OtherGroupDto> = {}): OtherGroupDto {
    return {
        artistId: artistName.length,
        artistName,
        memberName: "Wonyoung",
        isPast: false,
        ...overrides,
    };
}

function member(id: number, name: string, otherGroups: OtherGroupDto[]): MemberWithGroupsDto {
    return makeMember({ id, artistId: 1, name, otherGroups });
}

describe("OtherGroups", () => {
    it("renders nothing without other groups", () => {
        const { container } = render(<OtherGroups otherGroups={[]} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("marks only past groups with ex", () => {
        render(<OtherGroups otherGroups={[group("IVE"), group("IZ*ONE", { isPast: true })]} />);

        expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["IVE", "ex IZ*ONE"]);
    });

    it("links to the member page in the other group", () => {
        render(
            <MemoryRouter>
                <OtherGroups otherGroups={[group("IVE")]} withVideos />
            </MemoryRouter>,
        );

        expect(screen.getByRole("link", { name: "IVE" })).toHaveAttribute("href", "/artists/ive/members/wonyoung");
    });
});

describe("MemberList", () => {
    it("shows the other groups on the member card", () => {
        const artist = makeArtist({
            id: 1,
            name: "IZ*ONE",
            members: [
                member(10, "Wonyoung", [group("IVE")]),
                member(11, "Hitomi", []),
            ],
        });

        render(
            <MemoryRouter>
                <MemberList artist={artist} showFormer={false} />
            </MemoryRouter>,
        );

        const wonyoungCard = screen.getByRole("link", { name: "Open Wonyoung" });
        expect(within(wonyoungCard).getByRole("list", { name: "Other groups" })).toHaveTextContent("IVE");
        const hitomiCard = screen.getByRole("link", { name: "Open Hitomi" });
        expect(within(hitomiCard).queryByRole("list", { name: "Other groups" })).not.toBeInTheDocument();
    });
});
