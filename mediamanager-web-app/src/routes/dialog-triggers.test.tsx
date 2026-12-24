import { screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { Header } from "@/components/layout/header";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { createEntertainmentBackend } from "@/testing/msw/entertainment";
import { createKeywordBackend } from "@/testing/msw/keywords";
import { healthHandler, operational } from "@/testing/msw/health";
import { createVideoBackend } from "@/testing/msw/videos";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { DialogMusic } from "./music/components/dialog-music";
import { EntertainmentPage } from "./entertainment/entertainment-page";
import { DialogLinkInline } from "./videos/components/dialog-link-inline";

// The page keeps its search in the URL.
function EntertainmentInRouter() {
    return <MemoryRouter><EntertainmentPage /></MemoryRouter>;
}

// Base UI triggers already render a <button>. A nested <button> is invalid HTML,
// and a render function that drops its props loses the click handler.
describe("dialog triggers", () => {
    test.for([
        ["Add album", DialogMusic],
        ["Add channel", EntertainmentInRouter],
        ["Add video", DialogLinkInline],
    ] as const)("%s opens its dialog", async ([buttonName, Page], { worker }) => {
        worker.use(
            ...createAlbumBackend([]).handlers,
            ...createVideoBackend([]).handlers,
            ...createEntertainmentBackend([]).handlers,
            ...createKeywordBackend([]).handlers,
            artistsHandler([makeArtist()]),
        );
        const { user, queryClient } = renderWithQueryClient(<Page />);

        await user.click(screen.getByRole("button", { name: buttonName }));

        expect(await screen.findByRole("dialog")).toBeInTheDocument();
        expect(document.querySelector("button button")).toBeNull();
        // Let the requests of the page and its dialog finish inside this test.
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    });

    test("renders the header menu trigger without nesting interactive elements", async ({ worker }) => {
        worker.use(healthHandler(operational));
        renderWithQueryClient(
            <MemoryRouter>
                <Header />
            </MemoryRouter>,
        );

        expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
        // Wait for the status check, so the header shows its final buttons.
        await waitFor(() => expect(screen.getByTestId("system-status-dot")).toHaveClass("bg-success"));
        expect(document.querySelector("a button, button button")).toBeNull();
    });
});
