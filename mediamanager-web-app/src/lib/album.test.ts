import { describe, expect, it } from "vitest";
import { formatReleaseDate, youtubeMusicTrackUrl } from "./album";
import { formatGermanDate } from "./format-date";

describe("formatGermanDate", () => {
    it("uses the German day.month.year format", () => {
        expect(formatGermanDate("2026-11-25")).toBe("25.11.2026");
        expect(formatGermanDate("2026-06-01")).toBe("01.06.2026");
    });
});

describe("formatReleaseDate", () => {
    it("shows the exact date when it is known", () => {
        expect(formatReleaseDate({ releaseDate: "2026-06-01", releaseYear: 2026 })).toBe("01.06.2026");
    });

    it("falls back to the year", () => {
        expect(formatReleaseDate({ releaseDate: null, releaseYear: 2023 })).toBe("2023");
    });
});

describe("youtubeMusicTrackUrl", () => {
    it("opens the track inside its album playlist", () => {
        expect(youtubeMusicTrackUrl("gFyymeY7-7A", "OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo"))
            .toBe("https://music.youtube.com/watch?v=gFyymeY7-7A&list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo");
    });

    it("opens only the track without a playlist", () => {
        expect(youtubeMusicTrackUrl("gFyymeY7-7A", null)).toBe("https://music.youtube.com/watch?v=gFyymeY7-7A");
    });
});
