import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDiscography } from "./albums";

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("albums API", () => {
    it("loads the discography of an artist", async () => {
        const releases = [{
            browseId: "MPREb_1",
            title: "ASSEMBLE25",
            type: "album",
            releaseYear: 2025,
            coverUrl: null,
            imported: false,
        }];
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ releases }));
        vi.stubGlobal("fetch", fetchMock);

        await expect(fetchDiscography(4)).resolves.toEqual(releases);
        expect(fetchMock).toHaveBeenCalledWith("/api/artists/4/discography");
    });

    it("shows the backend's message, e.g. when the artist has no channel", async () => {
        const error = "Add a YouTube channel to this artist to load its releases.";
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error }, { status: 404 })));

        await expect(fetchDiscography(4)).rejects.toThrow(error);
    });
});
