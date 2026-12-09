import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { ArtistTabs } from "./artist-tabs";

function artist(
    id: number,
    name: string,
    status: "active" | "disbanded",
    gender: "female" | "male" | null = "female",
): ArtistWithMembersDto {
    return {
        id,
        name,
        genre: "K-Pop",
        gender,
        status,
        members: [],
        youtubeChannels: [],
    } as unknown as ArtistWithMembersDto;
}

const testArtists = [
    artist(1, "tripleS", "active"),
    artist(2, "IZ*ONE", "disbanded"),
    artist(3, "ARTMS", "active"),
    artist(4, "BTS", "active", "male"),
    artist(5, "KARD", "active", null),
];

const mocks = vi.hoisted(() => ({ useArtists: vi.fn() }));
vi.mock("@/hooks/useArtists", () => ({ useArtists: mocks.useArtists }));

beforeEach(() => {
    mocks.useArtists.mockReturnValue({ data: testArtists, isPending: false, isError: false });
});
vi.mock("@/hooks/useLinks", () => ({ useLinks: () => ({ data: [] }) }));
vi.mock("@/hooks/useAlbums", () => ({ useAlbums: () => ({ data: [] }) }));

describe("ArtistTabs", () => {
    it("shows only active artists by default and only disbanded ones when the switch is on", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open IZ*ONE" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("switch", { name: "Only disbanded" }));

        expect(screen.getByRole("link", { name: "Open IZ*ONE" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open tripleS" })).not.toBeInTheDocument();
    });

    it("shows the number of artists on each tab and updates it with the switch", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
        // Artists without a gender count as mixed.
        expect(tabNames()).toEqual(["Female 2", "Male 1", "Mixed 1"]);

        await user.click(screen.getByRole("switch", { name: "Only disbanded" }));

        expect(tabNames()).toEqual(["Female 1", "Male 0", "Mixed 0"]);
    });

    it("finds a group by a case-insensitive name and shows the matches per tab", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "triples");

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ARTMS" })).not.toBeInTheDocument();
        const tabNames = screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabNames).toEqual(["Female 1", "Male 0", "Mixed 0"]);
    });

    it("shows a hint when no group matches the search", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "unknown");

        expect(screen.getByText("No artists match your search.")).toBeInTheDocument();
    });

    it("shows loading cards instead of an empty list while artists load", () => {
        mocks.useArtists.mockReturnValue({ data: undefined, isPending: true, isError: false });
        render(
            <MemoryRouter>
                <ArtistTabs />
            </MemoryRouter>,
        );

        expect(screen.getByRole("status", { name: "Loading artists" })).toBeInTheDocument();
        expect(screen.queryByText("No artists in this category yet.")).not.toBeInTheDocument();
    });

});
