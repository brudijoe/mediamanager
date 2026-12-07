import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArtistWithMembersDto, MemberWithGroupsDto, OtherGroupDto } from "@/api/artists";
import { MemberList } from "./member-list";
import { getOtherGroupLabel } from "./other-group-label";
import { OtherGroups } from "./other-groups";

const mocks = vi.hoisted(() => ({ useLinks: vi.fn() }));

vi.mock("@/hooks/useLinks", () => ({ useLinks: mocks.useLinks }));

function group(artistName: string, overrides: Partial<OtherGroupDto> = {}): OtherGroupDto {
    return {
        artistId: artistName.length,
        artistName,
        artistStatus: "active",
        memberName: "Wonyoung",
        memberStatus: "active",
        ...overrides,
    };
}

function member(id: number, name: string, otherGroups: OtherGroupDto[]): MemberWithGroupsDto {
    return {
        id,
        artistId: 1,
        idolId: null,
        name,
        status: "active",
        aliases: [],
        otherGroups,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

beforeEach(() => {
    mocks.useLinks.mockReturnValue({ data: [] });
});

describe("getOtherGroupLabel", () => {
    it("shows an active group by its name", () => {
        expect(getOtherGroupLabel(group("IVE"))).toBe("IVE");
    });

    it("marks a disbanded group with ex", () => {
        expect(getOtherGroupLabel(group("IZ*ONE", { artistStatus: "disbanded" }))).toBe("ex IZ*ONE");
    });

    it("marks a group the member left with ex", () => {
        expect(getOtherGroupLabel(group("LOONA", { memberStatus: "former" }))).toBe("ex LOONA");
    });
});

describe("OtherGroups", () => {
    it("renders nothing without other groups", () => {
        const { container } = render(<OtherGroups otherGroups={[]} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("links to the member page in the other group", () => {
        render(
            <MemoryRouter>
                <OtherGroups otherGroups={[group("IVE")]} withLinks />
            </MemoryRouter>,
        );

        expect(screen.getByRole("link", { name: "IVE" })).toHaveAttribute("href", "/artists/ive/members/wonyoung");
    });
});

describe("MemberList", () => {
    it("shows the other groups on the member card", () => {
        const artist = {
            id: 1,
            name: "IZ*ONE",
            members: [
                member(10, "Wonyoung", [group("IVE")]),
                member(11, "Hitomi", []),
            ],
        } as unknown as ArtistWithMembersDto;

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
