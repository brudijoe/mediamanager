import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { describe, expect } from "vitest";
import { useArtists } from "@/hooks/useArtists";
import { createAlbumBackend, discographyHandler } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { ReleaseDto } from "@/types/types";
import { ImportReleasesDialog } from "./import-releases-dialog";

function release(overrides: Partial<ReleaseDto>): ReleaseDto {
    return {
        browseId: "MPREb_1",
        title: "ASSEMBLE25",
        type: "album",
        releaseYear: 2025,
        coverUrl: null,
        imported: false,
        ...overrides,
    };
}

const releases = [
    release({ browseId: "MPREb_1", title: "ASSEMBLE25" }),
    release({ browseId: "MPREb_2", title: "<LOVE&POP> pt.1", imported: true }),
    release({ browseId: "MPREb_3", title: "Girls Never Die", type: "ep", releaseYear: 2024 }),
    release({ browseId: "MPREb_4", title: "Hit the Floor", type: "single", releaseYear: null }),
];

function renderDialog() {
    return renderWithQueryClient(<ImportReleasesDialog artistId={4} artistName="tripleS" hasYouTubeChannel />);
}

// Reads the artist from the fake backend like the music page does,
// so a newly added channel reaches the dialog.
function DialogForSavedArtist() {
    const { data: artists = [] } = useArtists();
    const artist = artists.find((item) => item.id === 4);
    if (!artist) {
        return null;
    }
    return (
        <ImportReleasesDialog
            artistId={artist.id}
            artistName={artist.name}
            hasYouTubeChannel={artist.youtubeChannels.length > 0}
        />
    );
}

async function openDialog(worker: SetupWorker) {
    const backend = createAlbumBackend([]);
    worker.use(discographyHandler(releases), ...backend.handlers);
    const { user } = renderDialog();
    await user.click(screen.getByRole("button", { name: "Import releases" }));
    await screen.findByRole("dialog", { name: "Import releases" });
    return { backend, user };
}

describe("ImportReleasesDialog", () => {
    test("only loads the releases once the dialog is open", async ({ worker }) => {
        const requestedArtists: string[] = [];
        worker.use(http.get("/artists/{artistId}/discography", ({ params, response }) => {
            requestedArtists.push(params.artistId);
            return response(200).json({ releases });
        }));
        const { user } = renderDialog();
        expect(requestedArtists).toEqual([]);

        await user.click(screen.getByRole("button", { name: "Import releases" }));

        expect(await screen.findByRole("list", { name: "Albums" })).toBeInTheDocument();
        expect(requestedArtists).toEqual(["4"]);
    });

    test("lists albums apart from singles and EPs and disables imported ones", async ({ worker }) => {
        await openDialog(worker);

        const albums = await screen.findByRole("list", { name: "Albums" });
        expect(within(albums).getByText("ASSEMBLE25")).toBeInTheDocument();
        const singles = screen.getByRole("list", { name: "Singles & EPs" });
        expect(within(singles).getByText("Girls Never Die")).toBeInTheDocument();
        expect(within(singles).getByText("Hit the Floor")).toBeInTheDocument();
        expect(screen.getByRole("checkbox", { name: /Girls Never Die/ }).closest("li")).toHaveTextContent("Type: EP");

        expect(screen.getByRole("checkbox", { name: /<LOVE&POP> pt.1/ })).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByText("Imported")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Import" })).toBeDisabled();
    });

    test("imports the selected releases for the artist and closes", async ({ worker }) => {
        const { backend, user } = await openDialog(worker);

        await user.click(await screen.findByRole("checkbox", { name: /ASSEMBLE25/ }));
        await user.click(screen.getByRole("checkbox", { name: /Girls Never Die/ }));
        await user.click(screen.getByRole("button", { name: "Import (2)" }));

        // The releases are imported one after another, so wait until the dialog closes.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.albums.map((album) => [album.youtubeBrowseId, album.artistId])).toEqual([
            ["MPREb_1", 4],
            ["MPREb_3", 4],
        ]);
    });

    test("stays open with the failed releases selected", async ({ worker }) => {
        const { backend, user } = await openDialog(worker);
        // Girls Never Die fails; every other release goes on to the fake backend.
        worker.use(http.post("/albums", async ({ request, response }) => {
            const input = await request.clone().json();
            if (input.browseId === "MPREb_3") {
                return response(502).json({ error: "Could not load the album from YouTube Music." });
            }
            return undefined;
        }));

        await user.click(await screen.findByRole("checkbox", { name: /ASSEMBLE25/ }));
        await user.click(screen.getByRole("checkbox", { name: /Girls Never Die/ }));
        await user.click(screen.getByRole("button", { name: "Import (2)" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Girls Never Die: Could not load the album from YouTube Music.",
        );
        expect(screen.getByRole("checkbox", { name: /Girls Never Die/ })).toBeChecked();
        expect(screen.getByRole("checkbox", { name: /ASSEMBLE25/ })).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Import (1)" })).toBeEnabled();
        expect(backend.albums.map((album) => album.youtubeBrowseId)).toEqual(["MPREb_1"]);
    });

    test("shows when the releases cannot be loaded", async ({ worker }) => {
        worker.use(http.get("/artists/{artistId}/discography", ({ response }) =>
            response(502).json({ error: "YouTube Music is not available." })));
        const { user } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Import releases" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("YouTube Music is not available.");
    });

    test("offers to add a YouTube channel and then loads the releases", async ({ worker }) => {
        const artistBackend = createArtistBackend([makeArtist()]);
        worker.use(discographyHandler(releases), ...artistBackend.handlers);
        const { user } = renderWithQueryClient(<DialogForSavedArtist />);

        await user.click(await screen.findByRole("button", { name: "Import releases" }));
        const dialog = await screen.findByRole("dialog", { name: "Import releases" });
        expect(within(dialog).getByRole("note")).toHaveTextContent("tripleS has no YouTube channel yet.");
        expect(within(dialog).getByRole("button", { name: "Add YouTube channel" })).toBeInTheDocument();

        await user.click(within(dialog).getByRole("button", { name: "Add YouTube channel" }));
        await user.type(await screen.findByLabelText("YouTube channel URL"), "https://www.youtube.com/@triples_official");
        await user.click(screen.getByRole("button", { name: "Add channel" }));

        expect(await within(dialog).findByRole("list", { name: "Albums" })).toBeInTheDocument();
    });

    test("shows a loading state", async ({ worker }) => {
        worker.use(http.get("/artists/{artistId}/discography", () => delay("infinite")));
        const { user } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Import releases" }));

        expect(await screen.findByRole("status", { name: "Loading releases" })).toBeInTheDocument();
    });
});
