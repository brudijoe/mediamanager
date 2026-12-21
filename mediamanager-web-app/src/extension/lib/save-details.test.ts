import { describe, expect, it } from "vitest";
import { createApi } from "./api";
import { saveDetails, type EditedDetails } from "./save-details";
import { createArtist, createFakeBackend, createVideo } from "../testing/fake-backend";

const triples = createArtist(1, "tripleS", [{ id: 1, name: "ChaeWon" }, { id: 4, name: "HaYeon" }]);

const watched: EditedDetails = {
    status: "watched",
    rating: 9,
    skipped: false,
    description: "Mochiz bickering",
    artistId: 1,
    isCollaboration: false,
    memberIds: [1, 4],
    keywords: ["funny"],
};

function setup(videos = [createVideo({ artistId: 1, artistName: "tripleS", publishedAt: "2026-12-01" })]) {
    const backend = createFakeBackend({ videos, artists: [triples], keywords: ["funny"] });
    return { backend, api: createApi(backend.transport) };
}

describe("saveDetails", () => {
    it("saves the details of a video and keeps its publication date", async () => {
        const { backend, api } = setup();

        const video = await saveDetails({ api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], details: watched, currentSeconds: 0 });

        expect(video).toMatchObject({
            status: "watched",
            rating: 9,
            description: "Mochiz bickering",
            keywords: ["funny"],
            publishedAt: "2026-12-01",
        });
        expect(video.members.map((member) => member.name)).toEqual(["ChaeWon", "HaYeon"]);
    });

    it("adds a video that is not in Mediamanager yet, then saves its details", async () => {
        const { backend, api } = setup([]);

        const video = await saveDetails({ api, youtubeId: "hOavoHSG7qc", video: null, details: watched, currentSeconds: 42 });

        expect(backend.videos).toHaveLength(1);
        expect(backend.videos[0].url).toBe("https://www.youtube.com/watch?v=hOavoHSG7qc&t=42");
        expect(video).toMatchObject({ status: "watched", artistName: "tripleS" });
    });

    it("passes on what the server rejects", async () => {
        const { backend, api } = setup();

        await expect(saveDetails({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], details: { ...watched, artistId: null, memberIds: [] }, currentSeconds: 0,
        })).rejects.toThrow("An artist is required when a video is marked as watched.");
    });
});
