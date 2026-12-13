import { describe, expect } from "vitest";
import { http } from "@/testing/msw/http";
import { test } from "@/testing/msw/test";
import { fetchDiscography } from "./albums";

describe("albums API", () => {
    test("loads the discography of an artist", async ({ worker }) => {
        const releases = [{
            browseId: "MPREb_1",
            title: "ASSEMBLE25",
            type: "album" as const,
            releaseYear: 2025,
            coverUrl: null,
            imported: false,
        }];
        worker.use(http.get("/artists/{artistId}/discography", ({ params, response }) => {
            // Another artist's releases would be a wrong URL.
            if (params.artistId !== "4") {
                return response(404).json({ error: "Artist not found" });
            }
            return response(200).json({ releases });
        }));

        await expect(fetchDiscography(4)).resolves.toEqual(releases);
    });

    test("shows the backend's message, e.g. when the artist has no channel", async ({ worker }) => {
        const error = "Add a YouTube channel to this artist to load its releases.";
        worker.use(http.get("/artists/{artistId}/discography", ({ response }) => response(404).json({ error })));

        await expect(fetchDiscography(4)).rejects.toThrow(error);
    });
});
