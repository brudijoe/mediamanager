import { describe, expect, it } from "vitest";
import { getYouTubeVideoId } from "./youtube-video-id";

describe("getYouTubeVideoId", () => {
    it("reads the ID from watch, short, shorts, and embed links", () => {
        expect(getYouTubeVideoId("https://www.youtube.com/watch?v=wfaL-baiNUo")).toBe("wfaL-baiNUo");
        expect(getYouTubeVideoId("https://youtu.be/wfaL-baiNUo?t=10")).toBe("wfaL-baiNUo");
        expect(getYouTubeVideoId("https://m.youtube.com/shorts/wfaL-baiNUo")).toBe("wfaL-baiNUo");
        expect(getYouTubeVideoId("https://www.youtube-nocookie.com/embed/wfaL-baiNUo")).toBe("wfaL-baiNUo");
    });

    it("returns null for other sites, invalid IDs, and invalid URLs", () => {
        expect(getYouTubeVideoId("https://vimeo.com/123")).toBeNull();
        expect(getYouTubeVideoId("https://youtube.com/watch?v=short")).toBeNull();
        expect(getYouTubeVideoId("not a url")).toBeNull();
    });
});
