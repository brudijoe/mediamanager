// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen, within } from "@testing-library/react";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ToListenAlbumCard } from "./album-cards";

// A real image that loads, so the card shows the <img> and not the placeholder.
const coverUrl = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

describe("ToListenAlbumCard layout", () => {
    // Same order as the To-Watch cards: names, picture, then status and delete.
    test("stacks the title, a centered 160px cover, and the controls", async () => {
        renderWithQueryClient(
            <div className="w-80">
                <ToListenAlbumCard album={makeAlbum({ status: "to-listen", coverUrl })} />
            </div>,
        );

        const cover = (await screen.findByRole("img", { name: /^Cover of/ })).getBoundingClientRect();
        const card = screen.getByTestId(`album-card-${makeAlbum().id}`);
        const title = within(card).getByRole("heading").getBoundingClientRect();
        const status = within(card).getByRole("combobox").getBoundingClientRect();
        const deleteButton = within(card).getByRole("button", { name: /^Delete/ }).getBoundingClientRect();

        expect(cover.top).toBeGreaterThan(title.bottom);
        expect(cover.width).toBe(160);
        expect(cover.height).toBe(160);
        const cardBox = card.getBoundingClientRect();
        expect(cover.left - cardBox.left).toBeCloseTo(cardBox.right - cover.right, 0);
        expect(status.top).toBeGreaterThan(cover.bottom);
        expect(deleteButton.top).toBe(status.top);
        expect(deleteButton.left).toBeGreaterThan(status.right);
    });
});
