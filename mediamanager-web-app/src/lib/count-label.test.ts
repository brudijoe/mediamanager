import { describe, expect, it } from "vitest";
import { countLabel } from "./count-label";

describe("countLabel", () => {
    it("uses the singular only for one", () => {
        expect(countLabel(0, "video", "videos")).toBe("0 videos");
        expect(countLabel(1, "video", "videos")).toBe("1 video");
        expect(countLabel(2, "video", "videos")).toBe("2 videos");
    });
});
