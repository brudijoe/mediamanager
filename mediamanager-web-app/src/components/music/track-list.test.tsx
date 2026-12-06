import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { TrackList } from "./track-list";

const mocks = vi.hoisted(() => ({
    rateTrack: { mutate: vi.fn(), isPending: false, isError: false, error: null as Error | null, variables: undefined },
}));

vi.mock("@/hooks/useAlbums", () => ({ useRateTrack: () => mocks.rateTrack }));

beforeEach(() => {
    mocks.rateTrack = { mutate: vi.fn(), isPending: false, isError: false, error: null, variables: undefined };
});

describe("TrackList", () => {
    it("shows number, title and duration of each song", () => {
        render(<TrackList album={makeAlbum()} />);

        const songs = within(screen.getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("listitem");
        expect(songs).toHaveLength(2);
        expect(songs[0]).toHaveTextContent("1");
        expect(songs[0]).toHaveTextContent("Sad Girls Schemin'");
        expect(songs[0]).toHaveTextContent("2:42");
        expect(songs[1]).toHaveTextContent("1:01");
    });

    it("plays a song on YouTube Music inside its album", () => {
        render(<TrackList album={makeAlbum()} />);

        const playLink = screen.getByRole("link", { name: "Play Sad Girls Schemin' on YouTube Music" });
        expect(playLink).toHaveAttribute(
            "href",
            "https://music.youtube.com/watch?v=gFyymeY7-7A&list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo",
        );
        expect(playLink).toHaveAttribute("target", "_blank");
    });

    it("saves a rating for a song", async () => {
        const user = userEvent.setup();
        render(<TrackList album={makeAlbum()} />);

        await user.click(screen.getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "9" }));

        expect(mocks.rateTrack.mutate).toHaveBeenCalledWith({ albumId: 1, trackId: 2, rating: 9 });
    });

    it("removes a rating again", async () => {
        const user = userEvent.setup();
        render(<TrackList album={makeAlbum({ tracks: [makeTrack({ rating: 8 })] })} />);

        expect(screen.getByLabelText("Rating for Sad Girls Schemin'")).toHaveTextContent("8");
        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "–" }));

        expect(mocks.rateTrack.mutate).toHaveBeenCalledWith({ albumId: 1, trackId: 1, rating: null });
    });

    it("shows when a rating could not be saved", () => {
        mocks.rateTrack = { ...mocks.rateTrack, isError: true, error: new Error("The database is unavailable.") };

        render(<TrackList album={makeAlbum()} />);

        expect(screen.getByRole("alert")).toHaveTextContent("The database is unavailable.");
    });
});
