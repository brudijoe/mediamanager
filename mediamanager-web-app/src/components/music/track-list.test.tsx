import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { TrackList } from "./track-list";

// The ratings of an album as the fake backend has them now.
function savedRatings(backend: ReturnType<typeof createAlbumBackend>) {
    return backend.albums[0].tracks.map((track) => track.rating);
}

describe("TrackList", () => {
    test("shows number, title and duration of each song", () => {
        renderWithQueryClient(<TrackList album={makeAlbum()} />);

        const songs = within(screen.getByRole("list", { name: "Songs of <LOVE&POP> pt.1" })).getAllByRole("listitem");
        expect(songs).toHaveLength(2);
        expect(songs[0]).toHaveTextContent("1");
        expect(songs[0]).toHaveTextContent("Sad Girls Schemin'");
        expect(songs[0]).toHaveTextContent("2:42");
        expect(songs[1]).toHaveTextContent("1:01");
    });

    test("plays a song on YouTube Music inside its album", () => {
        renderWithQueryClient(<TrackList album={makeAlbum()} />);

        const playLink = screen.getByRole("link", { name: "Play Sad Girls Schemin' on YouTube Music" });
        expect(playLink).toHaveAttribute(
            "href",
            "https://music.youtube.com/watch?v=gFyymeY7-7A&list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo",
        );
        expect(playLink).toHaveAttribute("target", "_blank");
    });

    test("saves a rating for a song", async ({ worker }) => {
        const album = makeAlbum();
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<TrackList album={album} />);

        await user.click(screen.getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "9" }));

        await waitFor(() => expect(savedRatings(backend)).toEqual([null, 9]));
    });

    test("removes a rating again", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ rating: 8 })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<TrackList album={album} />);

        expect(screen.getByLabelText("Rating for Sad Girls Schemin'")).toHaveTextContent("8");
        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "–" }));

        await waitFor(() => expect(savedRatings(backend)).toEqual([null]));
    });

    test("skips a song instead of rating it", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ rating: 4 })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<TrackList album={album} />);

        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "Skip" }));

        await waitFor(() => expect(backend.albums[0].tracks[0]).toMatchObject({ rating: null, skipped: true }));
    });

    test("shows a skipped song as Skip and rates it again", async ({ worker }) => {
        const album = makeAlbum({ tracks: [makeTrack({ skipped: true })] });
        const backend = createAlbumBackend([album]);
        worker.use(...backend.handlers);
        const { user } = renderWithQueryClient(<TrackList album={album} />);

        expect(screen.getByLabelText("Rating for Sad Girls Schemin'")).toHaveTextContent("Skip");
        await user.click(screen.getByLabelText("Rating for Sad Girls Schemin'"));
        await user.click(await screen.findByRole("option", { name: "7" }));

        await waitFor(() => expect(backend.albums[0].tracks[0]).toMatchObject({ rating: 7, skipped: false }));
    });

    test("shows when a rating could not be saved", async ({ worker }) => {
        worker.use(http.patch("/albums/{id}/tracks/{trackId}", ({ response }) =>
            response(503).json({ error: "The database is unavailable." })));
        const { user } = renderWithQueryClient(<TrackList album={makeAlbum()} />);

        await user.click(screen.getByLabelText("Rating for Peer"));
        await user.click(await screen.findByRole("option", { name: "9" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
    });
});
