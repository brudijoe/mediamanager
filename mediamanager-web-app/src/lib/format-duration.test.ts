import { describe, expect, it } from "vitest";
import { formatAlbumSummary, formatTotalDuration, formatTrackDuration } from "./format-duration";

describe("formatTrackDuration", () => {
    it("formats minutes without a leading zero, like YouTube Music", () => {
        expect(formatTrackDuration(162)).toBe("2:42");
        expect(formatTrackDuration(61)).toBe("1:01");
        expect(formatTrackDuration(5)).toBe("0:05");
    });

    it("adds hours for long tracks", () => {
        expect(formatTrackDuration(3723)).toBe("1:02:03");
    });

    it("shows a dash when the duration is unknown", () => {
        expect(formatTrackDuration(null)).toBe("–");
    });
});

describe("formatTotalDuration", () => {
    it("rounds to whole minutes", () => {
        expect(formatTotalDuration(1026)).toBe("17 minutes");
        expect(formatTotalDuration(50)).toBe("1 minute");
    });

    it("adds hours for long albums", () => {
        expect(formatTotalDuration(3900)).toBe("1 hour 5 minutes");
        expect(formatTotalDuration(7200)).toBe("2 hours");
    });
});

describe("formatAlbumSummary", () => {
    it("combines song count and total duration", () => {
        expect(formatAlbumSummary(7, 1026)).toBe("7 songs · 17 minutes");
        expect(formatAlbumSummary(1, 162)).toBe("1 song · 3 minutes");
    });
});
