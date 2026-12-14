import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { describe, expect } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { YouTubeChannelsTab } from "./youtube-channels-tab";

const encodedUrl = "https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0/videos";
const readableUrl = "https://www.youtube.com/@13년차신인김채연/videos";
const channelName = "13년 차 신인 김채연 KimChaeYeon";
const artist = makeArtist({
  id: 1,
  type: "group",
  youtubeChannels: [{
    id: 8,
    artistId: 1,
    name: channelName,
    url: encodedUrl,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }],
});

// The tab gets the artist as a prop, so the tests check what the backend saved.
function renderTab(worker: SetupWorker, shownArtist: ArtistWithMembersDto = artist) {
  const backend = createArtistBackend([shownArtist]);
  worker.use(...backend.handlers);
  return { ...renderWithQueryClient(<YouTubeChannelsTab artist={shownArtist} />), backend };
}

describe("YouTubeChannelsTab", () => {
  test("links the channel name directly to YouTube and displays a readable URL", ({ worker }) => {
    renderTab(worker);
    const link = screen.getByRole("link", { name: /KimChaeYeon/ });
    expect(link).toHaveAttribute("href", encodedUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveTextContent(readableUrl);
  });

  test("adds a channel from its URL", async ({ worker }) => {
    const { user, backend } = renderTab(worker, { ...artist, youtubeChannels: [] });
    await user.click(screen.getByRole("button", { name: "Add YouTube channel" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("YouTube channel URL"), readableUrl);
    await user.click(within(dialog).getByRole("button", { name: "Add channel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(backend.artists[0].youtubeChannels.map((channel) => channel.url)).toEqual([readableUrl]);
  });

  test("opens edit in one click with a readable URL and saves the change", async ({ worker }) => {
    const { user, backend } = renderTab(worker);
    await user.click(screen.getByRole("button", { name: `Edit ${channelName}` }));
    const dialog = screen.getByRole("dialog");
    const input = within(dialog).getByLabelText("YouTube channel URL");
    expect(input).toHaveValue(readableUrl);
    await user.clear(input);
    await user.type(input, "https://www.youtube.com/@newchannel");
    await user.click(within(dialog).getByRole("button", { name: "Save channel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(backend.artists[0].youtubeChannels[0]).toMatchObject({ id: 8, url: "https://www.youtube.com/@newchannel" });
  });

  test("confirms before deleting a channel", async ({ worker }) => {
    const { user, backend } = renderTab(worker);
    await user.click(screen.getByRole("button", { name: `Delete ${channelName}` }));
    expect(backend.artists[0].youtubeChannels).toHaveLength(1);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(backend.artists[0].youtubeChannels).toHaveLength(0));
  });
});
