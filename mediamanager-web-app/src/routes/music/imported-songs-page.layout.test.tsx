import "@/index.css";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect } from "vitest";
import { page } from "vitest/browser";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import { createAlbumBackend } from "@/testing/msw/albums";
import { artistsHandler, makeArtist } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { ImportedSongsPage } from "./imported-songs-page";

describe("ImportedSongsPage layout", () => {
    // 320px is the smallest phone, 432px the phone the app is used on.
    for (const width of [320, 432]) {
        test(`shows the whole word Imported and does not scroll sideways at ${width}px`, async ({ worker }) => {
            const album = makeAlbum({
                status: "listened",
                artistId: 4,
                title: "pullup to busan 4 morE hypEr summEr it's gonna bE a fuckin moviE",
                tracks: [makeTrack({
                    title: "Dancing in the starlit night (feat. SEBii, The Deep & Effie)",
                    fromPc: true,
                    performers: ["tripleS", "SEBii", "The Deep", "Effie"].map((name) => ({ artistId: null, name })),
                })],
            });
            worker.use(artistsHandler([makeArtist()]), ...createAlbumBackend([album]).handlers);
            await page.viewport(width, 800);
            renderWithQueryClient(<MemoryRouter><ImportedSongsPage /></MemoryRouter>);

            const rating = await screen.findByRole("combobox", { name: /^Rating for/ });
            const value = rating.querySelector<HTMLElement>("[data-slot=select-value]")!;
            expect(value.textContent).toBe("Imported");
            expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
            expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
        });
    }
});
