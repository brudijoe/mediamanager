import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { ArtistList } from "./artist-list";
import { makeAlbum } from "@/testing/album-fixtures";
import { testVideo } from "@/testing/video-fixtures";
import { makeArtist, makeChannel, makeMember } from "@/testing/msw/artists";
import { storedImagesHandler } from "@/testing/msw/images";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto, VideoDto } from "@/types/types";

function artist(id: number, name: string) {
  return makeArtist({ id, name });
}

let nextVideoId = 1;
function video(artistId: number, status: VideoDto["status"] = "watched"): VideoDto {
  return { ...testVideo, id: nextVideoId++, artistId, status };
}

const videos = [
  video(1),
  video(2),
  video(2),
  video(2),
  video(3),
  // Not watched yet, so it must not count.
  video(4, "to-watch"),
];

function startBackend(worker: SetupWorker, albums: AlbumDto[] = []) {
  worker.use(...createVideoBackend(videos).handlers, ...createAlbumBackend(albums).handlers);
}

describe("ArtistList", () => {
  test("sorts by video count first, then alphabetically", async ({ worker }) => {
    startBackend(worker);
    renderWithQueryClient(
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

    // The order only changes once the videos are loaded.
    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(await within(triples).findByText("3 videos")).toBeInTheDocument();
    const names = screen
      .getAllByRole("link")
      .map((video) => video.getAttribute("aria-label"));
    expect(names).toEqual([
      "Open tripleS",
      "Open aespa",
      "Open Zeta",
      "Open Billlie",
      "Open Kep1er",
    ]);
  });

  test("shows the number of videos and listened releases, but no 0", async ({ worker }) => {
    startBackend(worker, [
      makeAlbum({ id: 1, artistId: 2, status: "listened" }),
      makeAlbum({ id: 2, artistId: 2, status: "listened" }),
      // Still being listened to, so it is not part of the discography yet.
      makeAlbum({ id: 3, artistId: 2, status: "listening" }),
    ]);
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList artists={[artist(2, "tripleS"), artist(3, "aespa"), artist(4, "Kep1er")]} />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(await within(triples).findByText("3 videos")).toBeInTheDocument();
    // Albums load separately from the videos, so they can arrive later.
    expect(await within(triples).findByText("2 releases")).toBeInTheDocument();
    const aespa = screen.getByRole("link", { name: "Open aespa" });
    expect(within(aespa).getByText("1 video")).toBeInTheDocument();
    expect(aespa).not.toHaveTextContent("release");
    expect(screen.getByRole("link", { name: "Open Kep1er" })).not.toHaveTextContent("video");
  });

  test("shows the average rating of the videos and of the music, only when there is one", async ({ worker }) => {
    startBackend(worker);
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

  test("shows the number of members, except for solo artists", async ({ worker }) => {
    startBackend(worker);
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[
            makeArtist({
              id: 2,
              name: "tripleS",
              members: [makeMember({ id: 1, name: "SeoYeon" }), makeMember({ id: 2, name: "HyeRin" })],
            }),
            makeArtist({ id: 3, name: "IU", type: "solo", members: [makeMember({ id: 3, name: "IU" })] }),
          ]}
        />
      </MemoryRouter>
    );

    const triples = screen.getByRole("link", { name: "Open tripleS" });
    expect(await within(triples).findByText("2 members")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: "Open IU" })).queryByText(/member/)).not.toBeInTheDocument();
  });

  test("shows the artist's picture, or a placeholder without one", async ({ worker }) => {
    startBackend(worker);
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

  test("shows only the releases of an artist saved for its music", async ({ worker }) => {
    worker.use(
      ...createVideoBackend([]).handlers,
      ...createAlbumBackend([makeAlbum({ status: "listened", artistId: 1 })]).handlers,
    );
    renderWithQueryClient(
      <MemoryRouter>
        <ArtistList
          artists={[makeArtist({ id: 1, name: "MAJORS", isMusicOnly: true })]}
        />
      </MemoryRouter>,
    );

    const card = screen.getByRole("link", { name: "Open MAJORS (music only)" });
    await waitFor(() => expect(card).toHaveTextContent("1 release"));
    expect(card).not.toHaveTextContent("video");
    expect(card).not.toHaveTextContent("member");
  });
});
