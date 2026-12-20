import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import type { AlbumDto } from "@/types/types";
import { DialogMusic } from "./dialog-music";

const albumLink = "https://music.youtube.com/playlist?list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo";

function CurrentPath() {
    return <p data-testid="current-path">{useLocation().pathname}</p>;
}

/** The dialog on the Music page with the saved album's card behind it, like the real page. */
function renderOnMusicPage(savedAlbum: AlbumDto) {
    return renderWithQueryClient(
        <MemoryRouter initialEntries={["/music"]}>
            <CurrentPath />
            <Routes>
                <Route path="/music" element={(
                    <>
                        <DialogMusic />
                        <div id={`album-${savedAlbum.id}`} tabIndex={-1}>Card of {savedAlbum.title}</div>
                    </>
                )} />
                <Route path="*" element={<p>Other page</p>} />
            </Routes>
        </MemoryRouter>,
    );
}

/** The saved album, and a backend that answers like the real one for a duplicate link. */
/** A backend without albums and artists: the dialog loads both to find an album already saved. */
function startEmptyBackend(worker: SetupWorker) {
    worker.use(...createAlbumBackend([]).handlers, artistsHandler([]));
}

function startBackendWithSavedAlbum(worker: SetupWorker, savedAlbum: AlbumDto) {
    worker.use(...createAlbumBackend([savedAlbum]).handlers, artistsHandler([makeArtist({ id: 4, name: "tripleS" })]));
    worker.use(http.post("/albums", ({ response }) =>
        response(409).json({ error: "This album has already been added.", albumId: savedAlbum.id })));
}

async function addAlbum(user: ReturnType<typeof renderWithQueryClient>["user"]) {
    await user.click(screen.getByRole("button", { name: "Add music" }));
    await user.type(screen.getByLabelText("Album link"), albumLink);
    await user.click(screen.getByRole("button", { name: "Add album" }));
}

describe("DialogMusic", () => {
    test("adds an album from a trimmed link", async ({ worker }) => {
        let sent: unknown;
        const backend = createAlbumBackend([]);
        worker.use(
            // Notes the link, then lets the fake backend add the album.
            http.post("/albums", async ({ request }) => {
                sent = await request.clone().json();
                return undefined;
            }),
            ...backend.handlers,
            artistsHandler([]),
        );
        const { user } = renderWithQueryClient(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));
        await user.type(screen.getByLabelText("Album link"), `  ${albumLink}  `);
        await user.click(screen.getByRole("button", { name: "Add album" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(sent).toEqual({ url: albumLink });
        expect(backend.albums).toHaveLength(1);
    });

    test("accepts no link longer than the backend allows", async ({ worker }) => {
        startEmptyBackend(worker);
        const { user } = renderWithQueryClient(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));

        expect(screen.getByLabelText("Album link")).toHaveAttribute("maxlength", "2048");
    });

    test("shows the error from the backend", async ({ worker }) => {
        startEmptyBackend(worker);
        worker.use(http.post("/albums", ({ response }) =>
            response(502).json({ error: "Could not load the album from YouTube Music." })));
        const { user } = renderWithQueryClient(<DialogMusic />);

        await addAlbum(user);

        expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the album from YouTube Music.");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    test("leads to the page of an album that is already saved", async ({ worker }) => {
        const savedAlbum = makeAlbum({ id: 12, artistId: 4, status: "listened" });
        startBackendWithSavedAlbum(worker, savedAlbum);
        const { user } = renderOnMusicPage(savedAlbum);

        await addAlbum(user);

        const note = await within(screen.getByRole("dialog")).findByRole("note");
        expect(note).toHaveTextContent("This album is already saved.");
        expect(note).toHaveTextContent("You have listened to it.");
        await user.click(await within(note).findByRole("link", { name: "Go to album" }));
        expect(screen.getByTestId("current-path").textContent).toBe("/artists/triples/music/2026/12");
    });

    test("shows the card of a saved album whose artist is not saved", async ({ worker }) => {
        const savedAlbum = makeAlbum({ id: 12, artistName: "ARTMS", status: "to-listen" });
        startBackendWithSavedAlbum(worker, savedAlbum);
        const { user } = renderOnMusicPage(savedAlbum);

        await addAlbum(user);
        const note = await within(screen.getByRole("dialog")).findByRole("note");
        expect(note).toHaveTextContent("It is in To-Listen.");
        await user.click(within(note).getByRole("button", { name: "Show album" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(screen.getByText(`Card of ${savedAlbum.title}`)).toHaveFocus();
    });
});
