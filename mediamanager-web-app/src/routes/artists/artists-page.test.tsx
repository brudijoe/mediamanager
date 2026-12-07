import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ArtistsPage } from "./artists-page";

vi.mock("@/hooks/useArtists", () => ({ useArtists: () => ({ data: [] }) }));
vi.mock("@/hooks/useLinks", () => ({ useLinks: () => ({ data: [] }) }));
vi.mock("@/hooks/useAlbums", () => ({ useAlbums: () => ({ data: [] }) }));

describe("ArtistsPage", () => {
    it("does not offer to add artists, because they are imported from kprofiles", () => {
        render(<ArtistsPage />, { wrapper: MemoryRouter });

        expect(screen.getByRole("tablist", { name: "Artist gender filters" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /add artist/i })).not.toBeInTheDocument();
    });
});
