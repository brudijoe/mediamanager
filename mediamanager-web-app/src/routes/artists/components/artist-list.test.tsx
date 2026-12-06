import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArtistList } from "./artist-list";
import type { ArtistWithMembersDto } from "@/api/artists";

const mocks = vi.hoisted(() => ({ useLinks: vi.fn() }));

vi.mock("@/hooks/useLinks", () => ({ useLinks: mocks.useLinks }));

function artist(id: number, name: string): ArtistWithMembersDto {
  return { id, name, genre: "K-Pop", members: [], youtubeChannels: [] } as unknown as ArtistWithMembersDto;
}

// Only the fields the list reads are needed here.
function video(artistId: number, status = "watched") {
  return { artistId, status };
}

beforeEach(() => {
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
});
