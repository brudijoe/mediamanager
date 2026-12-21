import { describe, expect, it } from "vitest";
import { createApi } from "./api";
import type { Scene } from "./scenes";
import { sendScenes } from "./send";
import { createArtist, createFakeBackend, createVideo } from "../testing/fake-backend";

const triples = createArtist(1, "tripleS", [{ id: 1, name: "ChaeWon" }, { id: 4, name: "HaYeon" }]);

function scene(overrides: Partial<Scene> = {}): Scene {
    return { id: "a", start: 565, end: 590, description: "", rating: null, memberIds: [4, 1], keywords: ["funny", "bickering"], ...overrides };
}

function setup(videos = [createVideo({ artistId: 1, artistName: "tripleS" })]) {
    const backend = createFakeBackend({ videos, artists: [triples], keywords: ["funny", "bickering"] });
    return { backend, api: createApi(backend.transport) };
}

describe("sendScenes", () => {
    it("saves a scene as a highlight and adds its members to the video", async () => {
        const { backend, api } = setup();

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], artistId: 1, videoMemberIds: null, scenes: [scene()], currentSeconds: 600,
        });

        expect(result.scenes).toEqual([]);
        expect(result.video.highlights).toMatchObject([
            { description: null, positionSeconds: 565, endSeconds: 590, keywords: ["funny", "bickering"] },
        ]);
        expect(result.video.members.map((member) => member.name)).toEqual(["ChaeWon", "HaYeon"]);
    });

    it("saves a new video as Watching with the chosen artist", async () => {
        const { backend, api } = setup([]);

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: null, artistId: 1, videoMemberIds: null, scenes: [scene()], currentSeconds: 600,
        });

        expect(backend.videos).toHaveLength(1);
        expect(backend.videos[0].url).toBe("https://www.youtube.com/watch?v=hOavoHSG7qc&t=600");
        expect(result.video).toMatchObject({ status: "watching", artistId: 1 });
        expect(result.video.highlights).toHaveLength(1);
    });

    it("adds the chosen members in the video, also without a scene that names them", async () => {
        const { backend, api } = setup();

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], artistId: 1, videoMemberIds: [1, 4], scenes: [scene({ memberIds: [4] })], currentSeconds: 600,
        });

        expect(result.video.members.map((member) => member.name)).toEqual(["ChaeWon", "HaYeon"]);
    });

    it("keeps scenes without an end for later", async () => {
        const { backend, api } = setup();
        const open = scene({ id: "open", start: 700, end: null });

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], artistId: 1, videoMemberIds: null, scenes: [scene(), open], currentSeconds: 700,
        });

        expect(result.scenes).toEqual([open]);
        expect(result.video.highlights).toHaveLength(1);
    });

    it("keeps a rejected scene with the reason", async () => {
        const { backend, api } = setup();
        const unknownKeyword = scene({ id: "b", keywords: ["teasing"] });

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], artistId: 1, videoMemberIds: null, scenes: [scene(), unknownKeyword], currentSeconds: 600,
        });

        expect(result.scenes).toEqual([{ ...unknownKeyword, error: "Unknown keywords: teasing." }]);
        expect(result.video.highlights).toHaveLength(1);
    });

    it("needs an artist before members can be added", async () => {
        const { backend, api } = setup([createVideo()]);

        await expect(sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: backend.videos[0], artistId: null, videoMemberIds: null, scenes: [scene()], currentSeconds: 600,
        })).rejects.toThrow("Choose the artist of the video first.");
        expect(backend.videos[0].highlights).toEqual([]);
    });

    it("uses the video someone saved in the meantime", async () => {
        const { backend, api } = setup();

        const result = await sendScenes({
            api, youtubeId: "hOavoHSG7qc", video: null, artistId: 1, videoMemberIds: null, scenes: [scene()], currentSeconds: 600,
        });

        expect(backend.videos).toHaveLength(1);
        expect(result.video.id).toBe(71);
    });
});
