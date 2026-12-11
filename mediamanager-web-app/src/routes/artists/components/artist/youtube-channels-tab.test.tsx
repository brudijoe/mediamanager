import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArtistWithMembersDto } from "@/api/artists";
import { YouTubeChannelsTab } from "./youtube-channels-tab";

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock("@/hooks/useArtists", () => ({
  useCreateYouTubeChannel: () => ({ mutate: mocks.create, isPending: false }),
  useUpdateYouTubeChannel: () => ({ mutate: mocks.update, isPending: false }),
  useDeleteYouTubeChannel: () => ({ mutate: mocks.remove, isPending: false }),
}));

const encodedUrl = "https://www.youtube.com/@13%EB%85%84%EC%B0%A8%EC%8B%A0%EC%9D%B8%EA%B9%80%EC%B1%84%EC%97%B0/videos";
const readableUrl = "https://www.youtube.com/@13년차신인김채연/videos";
const channelName = "13년 차 신인 김채연 KimChaeYeon";
const artist: ArtistWithMembersDto = {
  id: 1,
  name: "tripleS",
  genre: null,
  gender: "female",
  status: "active",
  debutDate: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  members: [],
  youtubeChannels: [{
    id: 8,
    artistId: 1,
    name: channelName,
    url: encodedUrl,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }],
};

beforeEach(() => vi.clearAllMocks());

describe("YouTubeChannelsTab", () => {
  it("links the channel name directly to YouTube and displays a readable URL", () => {
    render(<YouTubeChannelsTab artist={artist} />);
    const link = screen.getByRole("link", { name: /KimChaeYeon/ });
    expect(link).toHaveAttribute("href", encodedUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveTextContent(readableUrl);
  });

  it("adds a channel from its URL", async () => {
    const user = userEvent.setup();
    render(<YouTubeChannelsTab artist={{ ...artist, youtubeChannels: [] }} />);
    await user.click(screen.getByRole("button", { name: "Add YouTube channel" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("YouTube channel URL"), readableUrl);
    await user.click(within(dialog).getByRole("button", { name: "Add channel" }));
    expect(mocks.create).toHaveBeenCalledWith(
      { artistId: 1, url: readableUrl },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("opens edit in one click with a readable URL and saves the change", async () => {
    const user = userEvent.setup();
    render(<YouTubeChannelsTab artist={artist} />);
    await user.click(screen.getByRole("button", { name: `Edit ${channelName}` }));
    const dialog = screen.getByRole("dialog");
    const input = within(dialog).getByLabelText("YouTube channel URL");
    expect(input).toHaveValue(readableUrl);
    await user.clear(input);
    await user.type(input, "https://www.youtube.com/@newchannel");
    await user.click(within(dialog).getByRole("button", { name: "Save channel" }));
    expect(mocks.update).toHaveBeenCalledWith(
      { id: 8, url: "https://www.youtube.com/@newchannel" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("confirms before deleting a channel", async () => {
    const user = userEvent.setup();
    render(<YouTubeChannelsTab artist={artist} />);
    await user.click(screen.getByRole("button", { name: `Delete ${channelName}` }));
    expect(mocks.remove).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(mocks.remove).toHaveBeenCalledWith(8, expect.objectContaining({ onSuccess: expect.any(Function) }));
  });
});
