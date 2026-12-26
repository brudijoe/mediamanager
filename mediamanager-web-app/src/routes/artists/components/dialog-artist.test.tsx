import { screen, waitFor, within } from "@testing-library/react";
import type { SetupWorker } from "msw/browser";
import { describe, expect } from "vitest";
import { Button } from "@/components/ui/button";
import { createArtistBackend, makeArtist, makeMember } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { DialogArtist } from "./dialog-artist";

const artist = makeArtist({ id: 7, name: "IZ*ONE", type: "group", gender: "female", status: "active" });

function renderDialog(worker: SetupWorker, editedArtist = artist) {
    const backend = createArtistBackend([editedArtist]);
    worker.use(...backend.handlers);
    return { ...renderWithQueryClient(<DialogArtist artist={editedArtist} trigger={<Button>Edit IZ*ONE</Button>} />), backend };
}

describe("DialogArtist", () => {
    test("saves a changed status when editing an artist", async ({ worker }) => {
        const { user, backend } = renderDialog(worker);

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByLabelText("Status"));
        await user.click(await screen.findByRole("option", { name: "Disbanded" }));
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        // The dialog closes after saving.
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0]).toMatchObject({ id: 7, name: "IZ*ONE", type: "group", gender: "female", status: "disbanded" });
    });

    test("saves a changed type when editing an artist", async ({ worker }) => {
        const { user, backend } = renderDialog(worker);

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByLabelText("Type")).toHaveTextContent("Group");
        await user.click(within(dialog).getByLabelText("Type"));
        await user.click(await screen.findByRole("option", { name: "Band" }));
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0]).toMatchObject({ id: 7, type: "band" });
    });

    test("makes an artist saved only for its music a full one", async ({ worker }) => {
        const { user, backend } = renderDialog(worker, { ...artist, isMusicOnly: true });

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");
        const musicOnly = within(dialog).getByRole("checkbox", { name: "Music only" });
        expect(musicOnly).toBeChecked();
        await user.click(musicOnly);
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].isMusicOnly).toBe(false);
    });

    test("marks an artist with members as music only and keeps the members", async ({ worker }) => {
        const { user, backend } = renderDialog(worker, { ...artist, members: [makeMember({ id: 1, name: "ChaeYeon" })] });

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByRole("checkbox", { name: "Music only" }));
        await user.click(within(dialog).getByRole("button", { name: "Save artist" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(backend.artists[0].isMusicOnly).toBe(true);
        expect(backend.artists[0].members).toHaveLength(1);
    });

    test("accepts no name longer than the backend allows", async ({ worker }) => {
        const { user } = renderDialog(worker);

        await user.click(screen.getByRole("button", { name: "Edit IZ*ONE" }));
        const dialog = await screen.findByRole("dialog");

        expect(within(dialog).getByLabelText("Artist name *")).toHaveAttribute("maxlength", "100");
    });
});
