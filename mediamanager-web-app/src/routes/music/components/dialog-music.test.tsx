import { screen, waitFor } from "@testing-library/react";
import { describe, expect } from "vitest";
import { createAlbumBackend } from "@/testing/msw/albums";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { DialogMusic } from "./dialog-music";

const albumLink = "https://music.youtube.com/playlist?list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo";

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
        );
        const { user } = renderWithQueryClient(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));
        await user.type(screen.getByLabelText("Album link"), `  ${albumLink}  `);
        await user.click(screen.getByRole("button", { name: "Add album" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(sent).toEqual({ url: albumLink });
        expect(backend.albums).toHaveLength(1);
    });

    test("accepts no link longer than the backend allows", async () => {
        const { user } = renderWithQueryClient(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));

        expect(screen.getByLabelText("Album link")).toHaveAttribute("maxlength", "2048");
    });

    test("shows the error from the backend", async ({ worker }) => {
        worker.use(http.post("/albums", ({ response }) =>
            response(409).json({ error: "This album has already been added." })));
        const { user } = renderWithQueryClient(<DialogMusic />);

        await user.click(screen.getByRole("button", { name: "Add music" }));
        await user.type(screen.getByLabelText("Album link"), albumLink);
        await user.click(screen.getByRole("button", { name: "Add album" }));

        expect(await screen.findByText("This album has already been added.")).toBeInTheDocument();
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
});
