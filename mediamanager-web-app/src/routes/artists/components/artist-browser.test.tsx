import { screen, waitFor } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { describe, expect } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistBrowser } from "./artist-browser";

const testArtists = [
    makeArtist({ id: 1, name: "tripleS" }),
    makeArtist({ id: 2, name: "IZ*ONE", status: "disbanded" }),
    makeArtist({ id: 3, name: "ARTMS" }),
    makeArtist({ id: 4, name: "BTS", gender: "male" }),
    makeArtist({ id: 5, name: "KARD", gender: "mixed" }),
    makeArtist({ id: 6, name: "QWER", type: "band" }),
    makeArtist({ id: 7, name: "YENA", type: "solo" }),
    makeArtist({ id: 8, name: "Effie", type: "solo", isMusicOnly: true }),
    makeArtist({ id: 9, name: "MAJORS", status: "disbanded", isMusicOnly: true }),
];

function startBackend(worker: SetupWorker) {
    worker.use(
        ...createArtistBackend(testArtists).handlers,
        ...createVideoBackend([]).handlers,
        ...createAlbumBackend([]).handlers,
    );
}

function renderBrowser(worker: SetupWorker) {
    startBackend(worker);
    return renderBrowserOnly();
}

async function chooseFilter(user: UserEvent, name: string) {
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name }));
}

function renderBrowserOnly() {
    return renderWithQueryClient(
        <MemoryRouter>
            <ArtistBrowser />
        </MemoryRouter>,
    );
}

/** Stands in for an artist's page, with the browser's "Back". */
function FakeArtistPage() {
    const navigate = useNavigate();
    return <button type="button" onClick={() => navigate(-1)}>Back</button>;
}

function CurrentUrl() {
    const { pathname, search } = useLocation();
    return <span data-testid="current-url">{pathname + search}</span>;
}

describe("ArtistBrowser", () => {
    test("brings the search and the filters back when returning from an artist", async ({ worker }) => {
        startBackend(worker);
        const { user } = renderWithQueryClient(
            <MemoryRouter initialEntries={["/artists"]}>
                <Routes>
                    <Route path="/artists" element={<ArtistBrowser />} />
                    <Route path="/artists/:artist" element={<FakeArtistPage />} />
                </Routes>
                <CurrentUrl />
            </MemoryRouter>,
        );
        await screen.findByRole("link", { name: "Open tripleS" });
        await chooseFilter(user, "Solo");
        await user.keyboard("{Escape}");
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "s");
        expect(screen.getByTestId("current-url").textContent).toBe("/artists?types=group%2Cband&q=s");

        await user.click(screen.getByRole("link", { name: "Open tripleS" }));
        expect(screen.getByTestId("current-url").textContent).toBe("/artists/triples");
        await user.click(screen.getByRole("button", { name: "Back" }));

        expect(await screen.findByRole("searchbox", { name: "Search artists" })).toHaveValue("s");
        expect(await screen.findByRole("link", { name: "Open BTS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open YENA" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open QWER" })).not.toBeInTheDocument();
    });

    test("shows only active artists by default and only disbanded ones when that filter is on", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        expect(await screen.findByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open IZ*ONE" })).not.toBeInTheDocument();

        await chooseFilter(user, "Only disbanded");

        expect(screen.getByRole("link", { name: "Open IZ*ONE" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open tripleS" })).not.toBeInTheDocument();
    });

    test("shows artists saved only for their music with the others, and only them when that filter is on", async ({ worker }) => {
        const { user } = renderBrowser(worker);
        expect(await screen.findByRole("link", { name: "Open Effie (music only)" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        // Disbanded like IZ*ONE.
        expect(screen.queryByRole("link", { name: "Open MAJORS (music only)" })).not.toBeInTheDocument();

        await chooseFilter(user, "Music only");

        expect(screen.getByRole("link", { name: "Open Effie (music only)" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open tripleS" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("menuitemcheckbox", { name: "Only disbanded" }));

        expect(screen.getByRole("link", { name: "Open MAJORS (music only)" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open Effie (music only)" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open IZ*ONE" })).not.toBeInTheDocument();
    });

    test("shows artists of all genders in one list", async ({ worker }) => {
        renderBrowser(worker);

        expect(await screen.findByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open BTS" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open KARD" })).toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    test("hides the artists of a gender that is turned off", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        await screen.findByRole("link", { name: "Open BTS" });
        await chooseFilter(user, "Male");
        await user.click(screen.getByRole("menuitemcheckbox", { name: "Mixed" }));

        expect(screen.queryByRole("link", { name: "Open BTS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open KARD" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("menuitemcheckbox", { name: "Female" })).toBeChecked();
    });

    test("shows a hint when the filters hide every artist", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        await chooseFilter(user, "Female");
        await user.click(screen.getByRole("menuitemcheckbox", { name: "Male" }));
        await user.click(screen.getByRole("menuitemcheckbox", { name: "Mixed" }));

        expect(screen.getByText("No artists match the filters")).toBeInTheDocument();
    });

    test("hides the artists of a type that is turned off", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        expect(await screen.findByRole("link", { name: "Open QWER" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open YENA" })).toBeInTheDocument();

        await chooseFilter(user, "Solo");
        // The menu stays open, so a second filter needs no new click on "Filters".
        await user.click(screen.getByRole("menuitemcheckbox", { name: "Band" }));

        expect(screen.queryByRole("link", { name: "Open YENA" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open QWER" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.getByRole("menuitemcheckbox", { name: "Group" })).toBeChecked();
    });

    test("finds a group by a case-insensitive name", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "triples");

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ARTMS" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open BTS" })).not.toBeInTheDocument();
    });

    test("shows a hint when no group matches the search", async ({ worker }) => {
        const { user } = renderBrowser(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "unknown");

        expect(screen.getByText("No artists match your search and filters")).toBeInTheDocument();
    });

    test("shows loading cards instead of an empty list while artists load", async ({ worker }) => {
        startBackend(worker);
        // Added last, so it answers before the backend.
        worker.use(http.get("/artists", () => delay("infinite")));
        renderBrowserOnly();

        expect(await screen.findByRole("status", { name: "Loading artists" })).toBeInTheDocument();
        expect(screen.queryByText("No artists yet")).not.toBeInTheDocument();
    });

    test.for(["/videos", "/albums"] as const)("keeps the loading cards until %s are loaded, so the artists do not jump", async (path, { worker }) => {
        startBackend(worker);
        worker.use(http.get(path, () => delay("infinite")));
        const { queryClient } = renderBrowserOnly();

        // Only the held back list is still loading, so the artists are there.
        await waitFor(() => expect(queryClient.isFetching()).toBe(1));
        expect(screen.getByRole("status", { name: "Loading artists" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open tripleS" })).not.toBeInTheDocument();
    });
});
