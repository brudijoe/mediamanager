import { render as renderWithoutRouter, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { MemberDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";
import { MemberBadges } from "./member-badges";

function artistMember(id: number, status: MemberDto["status"] = "active"): MemberDto {
    return {
        id,
        artistId: 1,
        idolId: null,
        name: `Member ${id}`,
        status,
        aliases: [],
        imageSourceUrl: null,
        imageFile: null,
        imageFocusX: 50,
        imageFocusY: 25,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

function videoMember(id: number, artistName = "tripleS"): VideoDto["members"][number] {
    return { id, name: `Member ${id}`, status: "active", aliases: [], artistName };
}

function video(members: VideoDto["members"]): VideoDto {
    return {
        id: 1,
        url: "https://youtube.com/watch?v=1",
        thumbnailUrl: null,
        refreshRemainingMs: 0,
        title: "Badge War",
        description: null,
        channelName: null,
        channelId: null,
        publishedAt: null,
        englishSubtitles: null,
        subtitleCheckedAt: null,
        subtitleCheckFailed: false,
        subtitlesNeeded: true,
        positionSeconds: null,
        durationSeconds: null,
        rating: null,
        skipped: false,
        status: "watched",
        artistId: 1,
        artistName: "tripleS",
        isCollaboration: false,
        keywords: [],
        members,
        highlights: [],
        framesBlocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

// The badges are links, so they need a router around them.
function render(ui: ReactNode) {
    return renderWithoutRouter(<MemoryRouter>{ui}</MemoryRouter>);
}

const groupOfFive = [1, 2, 3, 4, 5].map((id) => artistMember(id));

describe("MemberBadges", () => {
    it("shows a dash when the video has no members", () => {
        render(<MemberBadges video={video([])} artistMembers={groupOfFive} />);

        expect(screen.getByText("—")).toBeInTheDocument();
    });

    it("shows every member when there are only a few", () => {
        render(<MemberBadges video={video([videoMember(1), videoMember(2)])} artistMembers={groupOfFive} />);

        expect(screen.getByText("Member 1")).toBeInTheDocument();
        expect(screen.getByText("Member 2")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("hides members after the third and expands them on click", async () => {
        const members = [1, 2, 3, 4].map((id) => videoMember(id));
        render(<MemberBadges video={video(members)} artistMembers={groupOfFive} />);

        expect(screen.getByText("Member 3")).toBeInTheDocument();
        expect(screen.queryByText("Member 4")).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Show 1 more members" }));
        expect(screen.getByText("Member 4")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Show fewer members" }));
        expect(screen.queryByText("Member 4")).not.toBeInTheDocument();
    });

    it("summarizes a video with every active member as All members", () => {
        const members = [1, 2, 3, 4, 5].map((id) => videoMember(id));
        render(<MemberBadges video={video(members)} artistMembers={groupOfFive} />);

        expect(screen.getByText("All members (5)")).toBeInTheDocument();
        expect(screen.queryByText("Member 1")).not.toBeInTheDocument();
    });

    it("ignores former members for All members and still lists guests", () => {
        const artistMembers = [...groupOfFive, artistMember(6, "former")];
        const members = [...[1, 2, 3, 4, 5].map((id) => videoMember(id)), videoMember(9, "ARTMS")];
        render(<MemberBadges video={video(members)} artistMembers={artistMembers} />);

        expect(screen.getByText("All members (5)")).toBeInTheDocument();
        expect(screen.getByText("Member 9 · ARTMS")).toBeInTheDocument();
    });

    it("links every member to their member page", () => {
        render(<MemberBadges video={video([videoMember(1)])} artistMembers={groupOfFive} />);

        expect(screen.getByRole("link", { name: "Member 1" }))
            .toHaveAttribute("href", "/artists/triples/members/member-1");
    });

    it("links guests to the member page in their own group", () => {
        render(<MemberBadges video={video([videoMember(9, "ARTMS")])} artistMembers={groupOfFive} />);

        expect(screen.getByRole("link", { name: "Member 9 · ARTMS" }))
            .toHaveAttribute("href", "/artists/artms/members/member-9");
    });

    it("does not link the All members summary", () => {
        const members = [1, 2, 3, 4, 5].map((id) => videoMember(id));
        render(<MemberBadges video={video(members)} artistMembers={groupOfFive} />);

        expect(screen.getByText("All members (5)")).not.toHaveAttribute("href");
        expect(screen.queryByRole("link", { name: "All members (5)" })).not.toBeInTheDocument();
    });
});
