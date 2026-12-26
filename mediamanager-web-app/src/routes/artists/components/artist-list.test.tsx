import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { ArtistList } from "./artist-list";
import type { ArtistWithMembersDto } from "@/api/artists";
import { makeArtist, makeChannel } from "@/testing/msw/artists";
import { storedImagesHandler } from "@/testing/msw/images";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";

function artist(id: number, name: string, counts: Partial<Pick<ArtistWithMembersDto, "videoCount" | "releaseCount">> = {}) {
  return makeArtist({ id, name, ...counts });
}

describe("ArtistList", () => {
  test("sorts by video count first, then alphabetically", () => {
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[
            artist(1, "Zeta", { videoCount: 1 }),
            artist(2, "tripleS", { videoCount: 3 }),
            artist(3, "aespa", { videoCount: 1 }),
            // Releases do not change the order.
            artist(4, "Kep1er", { releaseCount: 5 }),
            artist(5, "Billlie"),
          ]}
        />
      </MemoryRouter>
    );

    const names = screen.getAllByRole("link").map((link) => link.getAttribute("aria-label"));
    expect(names).toEqual([
      "Open tripleS",
      "Open aespa",
      "Open Zeta",
      "Open Billlie",
      "Open Kep1er",
    ]);
  });

  test("shows the number of videos and releases, but no 0", () => {
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[
            artist(2, "tripleS", { videoCount: 3, releaseCount: 2 }),
            artist(3, "aespa", { videoCount: 1 }),
            artist(4, "Kep1er"),
          ]}
        />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(within(triples).getByText("3 videos")).toBeInTheDocument();
    expect(within(triples).getByText("2 releases")).toBeInTheDocument();
    const aespa = screen.getByRole("link", { name: "Open aespa" });
    expect(within(aespa).getByText("1 video")).toBeInTheDocument();
    expect(aespa).not.toHaveTextContent("release");
    expect(screen.getByRole("link", { name: "Open Kep1er" })).not.toHaveTextContent("video");
  });

  test("shows the average rating of the videos and of the music, only when there is one", () => {
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[
            { ...artist(2, "tripleS"), videoRating: 8, musicRating: 6.5 },
            { ...artist(3, "aespa"), videoRating: 7.3 },
            artist(4, "Kep1er"),
          ]}
        />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(within(triples).getByLabelText("Video rating 8")).toBeInTheDocument();
    expect(within(triples).getByLabelText("Music rating 6.5")).toBeInTheDocument();
    const aespa = screen.getByRole("link", { name: "Open aespa" });
    expect(within(aespa).getByLabelText("Video rating 7.3")).toBeInTheDocument();
    expect(within(aespa).queryByLabelText(/Music rating/)).not.toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: "Open Kep1er" })).queryByLabelText(/rating/)).not.toBeInTheDocument();
  });

  test("shows the artist's picture, or a placeholder without one", async ({ worker }) => {
    worker.use(storedImagesHandler);
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[
            makeArtist({
              id: 2,
              name: "tripleS",
              imageFile: "channels/triples.jpg",
            }),
            makeArtist({
              id: 3,
              name: "aespa",
              youtubeChannels: [makeChannel({ id: 3, artistId: 3, type: "fan", imageFile: "channels/fan.jpg" })],
            }),
          ]}
        />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(await within(triples).findByRole("img", { name: "Picture of tripleS" }))
      .toHaveAttribute("src", "/api/images/channels/triples.jpg");
    const aespa = screen.getByRole("link", { name: "Open aespa" });
    expect(within(aespa).getByRole("img", { name: "No picture for aespa" })).toBeInTheDocument();
  });

  test("shows only the releases of an artist saved for its music", () => {
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[makeArtist({ id: 1, name: "MAJORS", isMusicOnly: true, releaseCount: 1 })]}
        />
      </MemoryRouter>,
    );

    const card = screen.getByRole("link", { name: "Open MAJORS (music only)" });
    expect(card).toHaveTextContent("1 release");
    expect(card).not.toHaveTextContent("video");
  });
});
