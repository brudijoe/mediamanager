import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { makeArtist } from "@/testing/msw/artists";
import { RelatedArtists } from "./related-artists";

const artms = makeArtist({ id: 2, name: "ARTMS", debutDate: "2024-05-31" });
const loossemble = makeArtist({ id: 3, name: "Loossemble", debutDate: "2023-09-15", status: "disbanded" });
const loona = makeArtist({
    id: 1,
    name: "LOONA",
    relatedArtists: [
        { artistId: 3, sharedMemberNames: ["ViVi"] },
        { artistId: 2, sharedMemberNames: ["HeeJin", "Kim Lip"] },
    ],
});
const allArtists = [artms, loona, loossemble];

describe("RelatedArtists", () => {
    it("shows the debut year, a link to the artist and the shared members", () => {
        render(
            <MemoryRouter>
                <RelatedArtists artist={loona} allArtists={allArtists} />
            </MemoryRouter>,
        );

        // In the order of the backend, not of the list of artists.
        const links = screen.getAllByRole("link").map((item) => item.getAttribute("href"));
        expect(links).toEqual(["/artists/loossemble", "/artists/artms"]);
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
