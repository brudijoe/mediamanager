import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistList } from "./artist-list";
import type { ArtistWithMembersDto } from "@/api/artists";
import { makeAlbum } from "@/testing/album-fixtures";

const mocks = vi.hoisted(() => ({ useLinks: vi.fn(), useAlbums: vi.fn() }));

vi.mock("@/hooks/useLinks", () => ({ useLinks: mocks.useLinks }));
vi.mock("@/hooks/useAlbums", () => ({ useAlbums: mocks.useAlbums }));

function artist(id: number, name: string): ArtistWithMembersDto {
  return { id, name, genre: "K-Pop", members: [], youtubeChannels: [] } as unknown as ArtistWithMembersDto;
}

// Only the fields the list reads are needed here.
function video(artistId: number, status = "watched") {
  return { artistId, status };
}

beforeEach(() => {
  mocks.useAlbums.mockReturnValue({ data: [] });
  mocks.useLinks.mockReturnValue({
    data: [
      video(1),
      video(2),
      video(2),
      video(2),
      video(3),
      // Not watched yet, so it must not count.
      video(4, "unwatched"),
    ],
  });
});

describe("ArtistList", () => {
  it("sorts by video count first, then alphabetically", () => {
    render(
      <MemoryRouter>
        <ArtistList
          artists={[
            artist(1, "Zeta"),
            artist(2, "tripleS"),
            artist(3, "aespa"),
            artist(4, "Kep1er"),
            artist(5, "Billlie"),
          ]}
        />
      </MemoryRouter>
    );

    const names = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("aria-label"));
    expect(names).toEqual([
      "Open tripleS",
      "Open aespa",
      "Open Zeta",
      "Open Billlie",
      "Open Kep1er",
    ]);
  });

  it("shows the number of listened releases", () => {
    mocks.useAlbums.mockReturnValue({
      data: [
        makeAlbum({ id: 1, artistId: 2, status: "listened" }),
        makeAlbum({ id: 2, artistId: 2, status: "listened" }),
        // Still being listened to, so it is not part of the discography yet.
        makeAlbum({ id: 3, artistId: 2, status: "listening" }),
      ],
    });
    render(
      <MemoryRouter>
        <ArtistList artists={[artist(2, "tripleS"), artist(3, "aespa")]} />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(within(triples).getByText("K-Pop · 3 videos · 2 releases")).toBeInTheDocument();
    const aespa = screen.getByRole("link", { name: "Open aespa" });
    expect(within(aespa).getByText("K-Pop · 1 video")).toBeInTheDocument();
  });
});
