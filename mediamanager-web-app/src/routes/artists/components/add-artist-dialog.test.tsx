import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { SetupWorker } from "msw/browser";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect } from "vitest";
import { createArtistBackend, makeArtist } from "@/testing/msw/artists";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { AddArtistDialog } from "./add-artist-dialog";

function CurrentPath() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

async function openDialog(worker: SetupWorker) {
  const backend = createArtistBackend([makeArtist({ id: 7, name: "tripleS" })]);
  worker.use(...backend.handlers);
  const { user } = renderWithQueryClient(
    <MemoryRouter initialEntries={["/artists"]}>
      <AddArtistDialog />
      <CurrentPath />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("button", { name: "Add artist" }));
  const dialog = await screen.findByRole("dialog");
  return { user, backend, dialog };
}

async function choose(user: UserEvent, dialog: HTMLElement, label: RegExp, option: string) {
  await user.click(within(dialog).getByLabelText(label));
  await user.click(await screen.findByRole("option", { name: option }));
}

async function fillIn(user: UserEvent, dialog: HTMLElement, url: string) {
  await user.type(within(dialog).getByLabelText(/YouTube Music link/), url);
  await choose(user, dialog, /^Type/, "Solo");
  await choose(user, dialog, /^Gender/, "Female");
}

describe("AddArtistDialog", () => {
  test("adds the artist with its music channel and opens its page", async ({ worker }) => {
    const { user, backend, dialog } = await openDialog(worker);

    await fillIn(user, dialog, "https://music.youtube.com/@Effie");
    await user.click(within(dialog).getByRole("button", { name: "Add artist" }));

    await waitFor(() => expect(screen.getByTestId("path").textContent).toBe("/artists/effie"));
    expect(backend.artists.at(-1)).toMatchObject({
      name: "Effie",
      type: "solo",
      gender: "female",
      status: "active",
      youtubeChannels: [{ type: "music", url: "https://music.youtube.com/@Effie" }],
    });
  });

  test("marks every missing field at once and focuses the first", async ({ worker }) => {
    const { user, backend, dialog } = await openDialog(worker);

    await user.click(within(dialog).getByRole("button", { name: "Add artist" }));

    expect(await within(dialog).findByText("Please paste a link.")).toBeInTheDocument();
    expect(within(dialog).getByText("Please choose a type.")).toBeInTheDocument();
    expect(within(dialog).getByText("Please choose a gender.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/YouTube Music link/)).toHaveFocus();

    await choose(user, dialog, /^Type/, "Band");
    expect(within(dialog).queryByText("Please choose a type.")).not.toBeInTheDocument();
    expect(backend.artists).toHaveLength(1);
  });

  test("leads to an artist that is saved already", async ({ worker }) => {
    const { user, backend, dialog } = await openDialog(worker);

    await fillIn(user, dialog, "https://music.youtube.com/@TRIPLES");
    await user.click(within(dialog).getByRole("button", { name: "Add artist" }));

    const link = await within(dialog).findByRole("link", { name: "Go to artist" });
    expect(link).toHaveAttribute("href", "/artists/triples");
    expect(within(dialog).getByText('It is saved as "tripleS".')).toBeInTheDocument();
    expect(backend.artists).toHaveLength(1);
  });

  test("shows why the artist could not be added until the link changes", async ({ worker }) => {
    const { user, dialog } = await openDialog(worker);
    worker.use(
      http.post("/artists/from-youtube-music", ({ response }) =>
        response(404).json({ error: "YouTube found no artist for this link." })),
    );

    await fillIn(user, dialog, "https://music.youtube.com/@typo");
    await user.click(within(dialog).getByRole("button", { name: "Add artist" }));
    expect(await within(dialog).findByText("YouTube found no artist for this link.")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/YouTube Music link/), "x");
    expect(within(dialog).queryByText("YouTube found no artist for this link.")).not.toBeInTheDocument();
  });
});
