import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { ArtistTabs } from "./artist-tabs";

function artist(id: number, name: string, status: "active" | "disbanded"): ArtistWithMembersDto {
    return {
        id,
        name,
        genre: "K-Pop",
        gender: "female",
        status,
        members: [],
        youtubeChannels: [],
    } as unknown as ArtistWithMembersDto;
}

vi.mock("@/hooks/useArtists", () => ({
    useArtists: () => ({
        data: [artist(1, "tripleS", "active"), artist(2, "IZ*ONE", "disbanded")],
    }),
}));
vi.mock("@/hooks/useLinks", () => ({ useLinks: () => ({ data: [] }) }));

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
});
