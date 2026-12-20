// Loads the real styles, so the field heights can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { describe, expect } from "vitest";
import { Button } from "@/components/ui/button";
import { makeAlbum } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { EditAlbumDialog } from "./edit-album-dialog";

describe("EditAlbumDialog layout", () => {
    test("shows the date field and the selects at the same height", async ({ worker }) => {
        const album = makeAlbum({ artistId: 4, status: "listened" });
        worker.use(...createAlbumBackend([album]).handlers);
        const { user } = renderWithQueryClient(<EditAlbumDialog album={album} trigger={<Button>Edit album</Button>} />);
        await user.click(screen.getByRole("button", { name: "Edit album" }));
        await screen.findByRole("dialog", { name: "Edit album" });

        const dateHeight = screen.getByLabelText("Release date").getBoundingClientRect().height;
        const typeHeight = screen.getByRole("combobox", { name: "Type" }).getBoundingClientRect().height;

        // shadcn decides the height; an override on one field would make the form uneven.
        // toBeCloseTo: the dialog's open animation scales it, which leaves sub-pixel rounding.
        expect(dateHeight).toBeCloseTo(typeHeight, 1);
    });
});
