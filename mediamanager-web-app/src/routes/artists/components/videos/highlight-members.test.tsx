import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { HighlightMembers } from "./highlight-members";
import type { VideoMember } from "./member-item";

function member(id: number, name: string, artistName: string | null = "tripleS"): VideoMember {
    return { id, name, status: "active", aliases: [], artistName };
}

const members = [member(1, "SooMin"), member(2, "YeonJi")];

function renderMembers(highlightMembers: VideoMember[] = members) {
    return render(
        <MemoryRouter>
            <HighlightMembers members={highlightMembers} videoArtistName="tripleS" />
        </MemoryRouter>,
    );
}

describe("HighlightMembers", () => {
    it("links each member to their member page", () => {
        renderMembers();

        expect(screen.getByRole("link", { name: "SooMin" })).toHaveAttribute(
            "href",
            "/artists/triples/members/soomin",
        );
        expect(screen.getByRole("link", { name: "YeonJi" })).toHaveAttribute(
            "href",
            "/artists/triples/members/yeonji",
        );
    });

    it("links collaboration guests to the page in their own group", () => {
        renderMembers([member(3, "Wonyoung", "IVE")]);

        expect(screen.getByRole("link", { name: "Wonyoung · IVE" })).toHaveAttribute(
            "href",
            "/artists/ive/members/wonyoung",
        );
    });

    it("shows a dash when the highlight has no members", () => {
        renderMembers([]);

        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
