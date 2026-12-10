import { describe, expect, it } from "vitest";
import { getHighQualityThumbnailUrl } from "./youtube-thumbnail";

describe("getHighQualityThumbnailUrl", () => {
    it("switches the default thumbnail to the high resolution one", () => {
        expect(getHighQualityThumbnailUrl("https://i.ytimg.com/vi/abc/hqdefault.jpg"))
            .toBe("https://i.ytimg.com/vi/abc/maxresdefault.jpg");
    });

    it("keeps query parameters", () => {
        expect(getHighQualityThumbnailUrl("https://i.ytimg.com/vi/abc/hqdefault.jpg?v=1"))
            .toBe("https://i.ytimg.com/vi/abc/maxresdefault.jpg?v=1");
    });

    it("leaves other URLs unchanged", () => {
        expect(getHighQualityThumbnailUrl("https://example.com/image.png"))
            .toBe("https://example.com/image.png");
    });
});
