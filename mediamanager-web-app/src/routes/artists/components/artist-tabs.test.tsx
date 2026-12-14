import { screen } from "@testing-library/react";
import { delay } from "msw";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import { createAlbumBackend } from "@/testing/msw/albums";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ArtistTabs } from "./artist-tabs";

const testArtists = [
    makeArtist({ id: 1, name: "tripleS" }),
    makeArtist({ id: 2, name: "IZ*ONE", status: "disbanded" }),
    makeArtist({ id: 3, name: "ARTMS" }),
    makeArtist({ id: 4, name: "BTS", gender: "male" }),
    makeArtist({ id: 5, name: "KARD", gender: "mixed" }),
    makeArtist({ id: 6, name: "QWER", type: "band" }),
    makeArtist({ id: 7, name: "YENA", type: "solo" }),
];

function startBackend(worker: SetupWorker) {
    worker.use(
        ...createArtistBackend(testArtists).handlers,
        ...createVideoBackend([]).handlers,
        ...createAlbumBackend([]).handlers,
    );
}

function renderTabs(worker: SetupWorker) {
    startBackend(worker);
    return renderTabsOnly();
}

async function chooseFilter(user: UserEvent, name: string) {
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name }));
}

function renderTabsOnly() {
    return renderWithQueryClient(
        <MemoryRouter>
            <ArtistTabs />
        </MemoryRouter>,
    );
}

describe("ArtistTabs", () => {
    test("shows only active artists by default and only disbanded ones when that filter is on", async ({ worker }) => {
        const { user } = renderTabs(worker);

        expect(await screen.findByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open IZ*ONE" })).not.toBeInTheDocument();

        await chooseFilter(user, "Only disbanded");

        expect(screen.getByRole("link", { name: "Open IZ*ONE" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open tripleS" })).not.toBeInTheDocument();
    });

    test("shows the number of artists on each tab and updates it with the filters", async ({ worker }) => {
        const { user } = renderTabs(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabNames()).toEqual(["Female 4", "Male 1", "Mixed 1"]);

        await chooseFilter(user, "Only disbanded");

        expect(tabNames()).toEqual(["Female 1", "Male 0", "Mixed 0"]);
    });

    test("hides the artists of a type that is turned off", async ({ worker }) => {
        const { user } = renderTabs(worker);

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

    test("finds a group by a case-insensitive name and shows the matches per tab", async ({ worker }) => {
        const { user } = renderTabs(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "triples");

        expect(screen.getByRole("link", { name: "Open tripleS" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Open ARTMS" })).not.toBeInTheDocument();
        const tabNames = screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabNames).toEqual(["Female 1", "Male 0", "Mixed 0"]);
    });

    test("shows a hint when no group matches the search", async ({ worker }) => {
        const { user } = renderTabs(worker);

        await screen.findByRole("link", { name: "Open tripleS" });
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "unknown");

        expect(screen.getByText("No artists match your search.")).toBeInTheDocument();
    });

    test("shows loading cards instead of an empty list while artists load", async ({ worker }) => {
        startBackend(worker);
        // Added last, so it answers before the backend.
        worker.use(http.get("/artists", () => delay("infinite")));
        renderTabsOnly();

        expect(await screen.findByRole("status", { name: "Loading artists" })).toBeInTheDocument();
        expect(screen.queryByText("No artists in this category yet.")).not.toBeInTheDocument();
    });
});
