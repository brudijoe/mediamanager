import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { ArtistMusicPage, ArtistMusicYearPage } from "./artist-music-page";

const artist = { id: 4, name: "tripleS", members: [], youtubeChannels: [] };

const albums = [
    makeAlbum({
        id: 1,
        artistId: 4,
        // YouTube spells the artist differently; the links must still use our artist.
        artistName: "tripleS (트리플에스)",
        status: "listened",
        rating: 9,
        tracks: [
            makeTrack({ id: 11, position: 1, title: "Girls Never Die", rating: 10 }),
            makeTrack({ id: 12, position: 2, title: "Dimension", rating: 9 }),
            makeTrack({ id: 13, position: 3, title: "Unrated", rating: null }),
        ],
    }),
    makeAlbum({ id: 2, artistId: 4, title: "ASSEMBLE24", releaseDate: "2024-08-01", releaseYear: 2024, status: "listened" }),
    // Not part of the discography: still listening, or another artist.
    makeAlbum({ id: 3, artistId: 4, title: "Still listening", status: "listening" }),
    makeAlbum({ id: 4, artistId: 9, title: "Other artist", status: "listened" }),
];

function CurrentUrl() {
    const location = useLocation();
    return <p data-testid="current-url">{location.pathname + location.search}</p>;
}

function renderMusicPage(path = "/artists/triples/music") {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={[path]}>
            <CurrentUrl />
            <Routes>
                {/* The music pages read the artist from the layout's outlet context. */}
                <Route path="/artists/:artistSlug" element={<Outlet context={artist} />}>
                    <Route path="music" element={<ArtistMusicPage />} />
                    <Route path="music/:year" element={<ArtistMusicYearPage />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

// Starts the fake backend with these albums and waits until the page shows them.
async function renderWithAlbums(worker: SetupWorker, albumList: AlbumDto[] = albums, path?: string) {
    worker.use(...createAlbumBackend(albumList).handlers);
    const result = renderMusicPage(path);
    await waitFor(() => expect(screen.queryByRole("status", { name: "Loading music" })).not.toBeInTheDocument());
    return result;
}

// Opens "Filters", clicks one entry and closes the menu again.
// View and rating are radio items, the release types are checkboxes.
async function chooseFilter(user: UserEvent, name: string, role: "menuitemradio" | "menuitemcheckbox" = "menuitemradio") {
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole(role, { name }));
    await user.keyboard("{Escape}");
}

describe("ArtistMusicPage", () => {
    test("groups the listened releases by year and links them to the album page", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker);

        expect(screen.getByRole("link", { name: "2026 releases (1)" })).toBeInTheDocument();
        expect(screen.queryByText("Still listening")).not.toBeInTheDocument();
        expect(screen.queryByText("Other artist")).not.toBeInTheDocument();

        await user.click(screen.getByRole("link", { name: "2024 releases (1)" }));
        expect(screen.getByTestId("current-url").textContent).toBe("/artists/triples/music/2024");
        const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
        expect(within(breadcrumb).getByRole("link", { name: "Music" })).toHaveAttribute("href", "/artists/triples/music");
        expect(within(breadcrumb).getByText("2024")).toHaveAttribute("aria-current", "page");
        const releases = screen.getByRole("list", { name: "tripleS releases from 2024" });
        expect(within(releases).getByRole("link", { name: /ASSEMBLE24/ }))
            .toHaveAttribute("href", "/artists/triples/music/2024/2");
    });

    test("shows the release and song counts in the boxes, like the Music card", async ({ worker }) => {
        await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, status: "listened", trackCount: 10 }),
            makeAlbum({ id: 2, artistId: 4, title: "ASSEMBLE24", releaseDate: "2024-08-01", releaseYear: 2024, status: "listened", trackCount: 1 }),
        ]);

        expect(screen.getByRole("button", { name: "All releases (2)" })).toHaveTextContent("2 releases·11 songs");
        expect(screen.getByRole("link", { name: "2026 releases (1)" })).toHaveTextContent("1 release·10 songs");
        expect(screen.getByRole("link", { name: "2024 releases (1)" })).toHaveTextContent("1 release·1 song");
    });

    // The page has no search, so "Filters" and the import sit right of the breadcrumb.
    test("puts the import of releases before the filters", async ({ worker }) => {
        await renderWithAlbums(worker);

        const filters = screen.getByRole("button", { name: "Filters" });
        const importButton = screen.getByRole("button", { name: "Import releases" });
        expect(filters.compareDocumentPosition(importButton) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
        expect(screen.getByRole("link", { name: "2024 releases (1)" })
            .compareDocumentPosition(importButton) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    });

    test("shows all releases together, newest first", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker);

        await user.click(screen.getByRole("button", { name: "All releases (2)" }));
        const releases = screen.getByRole("list", { name: "All tripleS releases" });
        expect(within(releases).getAllByRole("link").map((link) => link.textContent)).toEqual([
            expect.stringContaining("<LOVE&POP> pt.1"),
            expect.stringContaining("ASSEMBLE24"),
        ]);
    });

    test("shows the average rating of all songs and of each year", async ({ worker }) => {
        await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, status: "listened", releaseDate: "2024-10-11", releaseYear: 2024, tracks: [makeTrack({ id: 1, rating: 10 })] }),
            makeAlbum({
                id: 2,
                artistId: 4,
                status: "listened",
                releaseDate: "2023-10-11",
                releaseYear: 2023,
                tracks: [makeTrack({ id: 2, rating: 7 }), makeTrack({ id: 3, rating: 7 })],
            }),
        ]);

        // 24 / 3 songs, not the average of the two releases.
        expect(within(screen.getByRole("button", { name: "All releases (2)" })).getByLabelText("Music rating 8")).toBeInTheDocument();
        expect(within(screen.getByRole("link", { name: "2023 releases (1)" })).getByLabelText("Music rating 7")).toBeInTheDocument();
    });

    test("shows type, date, rating and skipped songs of a release", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [
            makeAlbum({
                artistId: 4,
                status: "listened",
                releaseDate: "2024-10-11",
                releaseYear: 2024,
                rating: 6.6,
                tracks: [makeTrack({ id: 1, skipped: true }), makeTrack({ id: 2, skipped: true })],
            }),
        ]);

        await user.click(screen.getByRole("link", { name: "2024 releases (1)" }));
        const release = await screen.findByRole("list", { name: "tripleS releases from 2024" });
        // Type and rating as plain badges, the rating always first.
        expect(release).toHaveTextContent("6.6·Album·11.10.2024·2 songs skipped");
        expect(release).not.toHaveTextContent("Type:");
        expect(release).not.toHaveTextContent("Rating:");
        // The average as a badge in the color of its level.
        expect(within(release).getByLabelText("Music rating 6.6")).toHaveClass("text-rating-6");
    });

    test("hides release types that are turned off in the filters", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, status: "listened", type: "album", title: "Album" }),
            makeAlbum({ id: 2, artistId: 4, status: "listened", type: "single", title: "Single" }),
        ]);

        await chooseFilter(user, "Album", "menuitemcheckbox");
        await user.click(screen.getByRole("button", { name: "All releases (1)" }));
        const releases = screen.getByRole("list", { name: "All tripleS releases" });
        expect(within(releases).getByRole("link", { name: /Single/ })).toBeInTheDocument();
        expect(within(releases).queryByRole("link", { name: /Album/ })).not.toBeInTheDocument();

        await chooseFilter(user, "Single", "menuitemcheckbox");
        expect(screen.getByText("No releases match the filters")).toBeInTheDocument();
    });

    test("shows the songs rated 10 first and more with the rating filter", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker);

        await chooseFilter(user, "Songs");
        const songs = screen.getByRole("list", { name: "Best songs of tripleS" });
        expect(within(songs).getByText("Girls Never Die")).toBeInTheDocument();
        expect(within(songs).queryByText("Dimension")).not.toBeInTheDocument();
        expect(within(songs).getByRole("link", { name: "<LOVE&POP> pt.1 · 2026" }))
            .toHaveAttribute("href", "/artists/triples/music/2026/1");
        expect(within(songs).getByRole("link", { name: "Play Girls Never Die on YouTube Music" }))
            .toHaveAttribute("href", expect.stringContaining("music.youtube.com/watch?v=gFyymeY7-7A"));

        await chooseFilter(user, "All");

        const allSongs = screen.getByRole("list", { name: "Best songs of tripleS" });
        expect(within(allSongs).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
            expect.stringContaining("Girls Never Die"),
            expect.stringContaining("Dimension"),
        ]);
    });

    test("filters the releases by their average rating, separately from the songs", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, title: "Great", status: "listened", rating: 9.2 }),
            makeAlbum({ id: 2, artistId: 4, title: "Good", status: "listened", rating: 8.7, releaseDate: "2024-08-01", releaseYear: 2024 }),
        ]);

        // All releases at first.
        expect(screen.getByRole("button", { name: "All releases (2)" })).toBeInTheDocument();
        await chooseFilter(user, "9+");
        // 8.7 is level 8, so it is not "9+".
        expect(screen.getByRole("button", { name: "All releases (1)" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "2024 releases (1)" })).not.toBeInTheDocument();
        // A year opens with the same filter.
        expect(screen.getByRole("link", { name: "2026 releases (1)" })).toHaveAttribute("href", "/artists/triples/music/2026?releaseRating=9");

        // The songs keep their own rating, which starts at 10.
        await chooseFilter(user, "Songs");
        await user.click(screen.getByRole("button", { name: "Filters" }));
        expect(await screen.findByRole("menuitemradio", { name: "10" })).toHaveAttribute("aria-checked", "true");
    });

    test("shows an empty state when no release reaches the rating", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, status: "listened", rating: 7.5 }),
        ]);

        await chooseFilter(user, "10");
        expect(screen.getByText("No releases match the filters")).toBeInTheDocument();
    });

    test("keeps \"All releases\" open when switching to songs and back", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker);

        await user.click(screen.getByRole("button", { name: "All releases (2)" }));
        await chooseFilter(user, "Songs");
        await chooseFilter(user, "Releases");

        expect(screen.getByRole("list", { name: "All tripleS releases" })).toBeVisible();
    });

    test("filters the releases of a year by type, without the choice between releases and songs", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [
            makeAlbum({ id: 1, artistId: 4, status: "listened", type: "album", title: "Album" }),
            makeAlbum({ id: 2, artistId: 4, status: "listened", type: "single", title: "Single" }),
        ], "/artists/triples/music/2026?view=songs");

        // A year only lists releases, also when the music page showed the songs.
        const releases = screen.getByRole("list", { name: "tripleS releases from 2026" });
        expect(within(releases).getByRole("link", { name: /Album/ })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Filters" }));
        expect(screen.queryByRole("menuitemradio", { name: "Songs" })).not.toBeInTheDocument();
        await user.click(await screen.findByRole("menuitemcheckbox", { name: "Album" }));
        await user.keyboard("{Escape}");

        expect(within(releases).queryByRole("link", { name: /Album/ })).not.toBeInTheDocument();
        expect(within(releases).getByRole("link", { name: /Single/ })).toBeInTheDocument();
    });

    test("shows an empty state for a year without listened releases", async ({ worker }) => {
        await renderWithAlbums(worker, albums, "/artists/triples/music/2019");

        expect(screen.getByText("No listened releases from 2019")).toBeInTheDocument();
    });

    test("shows empty states without listened releases", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [makeAlbum({ artistId: 4, status: "listening" })]);

        expect(screen.getByText("No listened releases of tripleS yet")).toBeInTheDocument();
        await chooseFilter(user, "Songs");
        expect(screen.getByText("No listened releases of tripleS yet")).toBeInTheDocument();
    });

    test("shows an empty state when no song has the rating", async ({ worker }) => {
        const { user } = await renderWithAlbums(worker, [makeAlbum({ artistId: 4, status: "listened" })]);

        await chooseFilter(user, "Songs");
        expect(screen.getByText("No songs with this rating yet")).toBeInTheDocument();
    });

    test("shows a loading state while albums load", async ({ worker }) => {
        worker.use(http.get("/albums", () => delay("infinite")));
        renderMusicPage();
        expect(await screen.findByRole("status", { name: "Loading music" })).toBeInTheDocument();
    });
});
