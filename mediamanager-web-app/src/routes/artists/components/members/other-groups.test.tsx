import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { MemberWithGroupsDto, OtherGroupDto } from "@/api/artists";
import { testVideo } from "@/testing/video-fixtures";
import { makeArtist } from "@/testing/msw/artists";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { MemberList } from "./member-list";
import { getOtherGroupLabel } from "./other-group-label";
import { OtherGroups } from "./other-groups";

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
        imageSourceUrl: null,
        imageFile: null,
        imageFocusX: 50,
        imageFocusY: 25,
        otherGroups,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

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
                <OtherGroups otherGroups={[group("IVE")]} withVideos />
            </MemoryRouter>,
        );

        expect(screen.getByRole("link", { name: "IVE" })).toHaveAttribute("href", "/artists/ive/members/wonyoung");
    });
});

describe("MemberList", () => {
    test("shows the other groups on the member card", async ({ worker }) => {
        // The cards count the videos of each member.
        const video = { ...testVideo, members: [{ id: 10, name: "Wonyoung", status: "active" as const, aliases: [], artistName: "IZ*ONE" }] };
        worker.use(...createVideoBackend([video]).handlers);
        const artist = makeArtist({
            id: 1,
            name: "IZ*ONE",
            members: [
                member(10, "Wonyoung", [group("IVE")]),
                member(11, "Hitomi", []),
            ],
        });

        renderWithQueryClient(
            <MemoryRouter>
                <MemberList artist={artist} showFormer={false} />
            </MemoryRouter>,
        );

        const wonyoungCard = screen.getByRole("link", { name: "Open Wonyoung" });
        // Wait for the videos, so the card shows its final content.
        expect(await within(wonyoungCard).findByText(/1 total video ·/)).toBeInTheDocument();
        expect(within(wonyoungCard).getByRole("list", { name: "Other groups" })).toHaveTextContent("IVE");
        const hitomiCard = screen.getByRole("link", { name: "Open Hitomi" });
        expect(within(hitomiCard).queryByRole("list", { name: "Other groups" })).not.toBeInTheDocument();
    });
});
