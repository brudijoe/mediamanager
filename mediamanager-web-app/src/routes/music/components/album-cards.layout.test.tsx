// Loads the real styles, so sizes can be measured in the browser.
import "@/index.css";
import { screen } from "@testing-library/react";
import { describe, expect } from "vitest";
import { makeAlbum } from "@/testing/album-fixtures";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ToListenAlbumCard } from "./album-cards";

// A real image that loads, so the card shows the <img> and not the placeholder.
const coverUrl = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

describe("ToListenAlbumCard layout", () => {
    test("keeps the same padding above and below the cover", async () => {
        renderWithQueryClient(<ToListenAlbumCard album={makeAlbum({ status: "to-listen", coverUrl })} />);

        const cover = await screen.findByRole("img", { name: /^Cover of/ });
        const card = screen.getByTestId(`album-card-${makeAlbum().id}`).getBoundingClientRect();
        const coverBox = cover.getBoundingClientRect();

        expect(coverBox.top - card.top).toBeGreaterThan(0);
        expect(coverBox.top - card.top).toBeCloseTo(card.bottom - coverBox.bottom, 0);
    });
});
