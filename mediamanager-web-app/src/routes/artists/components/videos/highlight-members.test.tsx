import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { HighlightMembers } from "./highlight-members";
import type { VideoMember } from "./member-item";

function member(id: number, name: string, artistName: string | null = "tripleS"): VideoMember {
    return { id, name, status: "active", aliases: [], artistName };
}

const members = [member(1, "SooMin"), member(2, "YeonJi")];

function renderAt(path: string, highlightMembers: VideoMember[] = members) {
    const element = <HighlightMembers members={highlightMembers} videoArtistName="tripleS" />;
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/artists/:artistSlug/members/:memberSlug" element={element} />
                <Route path="/artists/:artistSlug/keywords/:keyword" element={element} />
            </Routes>
        </MemoryRouter>,
    );
}

describe("HighlightMembers", () => {
    it("links each member to their member page", () => {
        renderAt("/artists/triples/keywords/funny");

        expect(screen.getByRole("link", { name: "SooMin" })).toHaveAttribute(
            "href",
            "/artists/triples/members/soomin",
        );
        expect(screen.getByRole("link", { name: "YeonJi" })).toHaveAttribute(
            "href",
            "/artists/triples/members/yeonji",
        );
    });

    it("shows the member of the open page grayed out instead of as a link", () => {
        renderAt("/artists/triples/members/yeonji");

        expect(screen.getByRole("link", { name: "SooMin" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "YeonJi" })).not.toBeInTheDocument();
        expect(screen.getByText("YeonJi")).toHaveAttribute("aria-current", "page");
    });

    it("links collaboration guests to the page in their own group", () => {
        renderAt("/artists/triples/members/yeonji", [member(3, "Wonyoung", "IVE")]);

        expect(screen.getByRole("link", { name: "Wonyoung · IVE" })).toHaveAttribute(
            "href",
            "/artists/ive/members/wonyoung",
        );
    });

    it("shows a dash when the highlight has no members", () => {
        renderAt("/artists/triples/members/yeonji", []);

        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
