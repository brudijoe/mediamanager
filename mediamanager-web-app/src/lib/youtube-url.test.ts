import { describe, expect, it } from "vitest";
import { getYouTubeTimestampSeconds, getYouTubeVideoId } from "./youtube-url";

describe("getYouTubeVideoId", () => {
    it.each([
        "https://www.youtube.com/watch?v=hnd_600CsKk&t=926s",
        "https://youtube.com/watch?v=hnd_600CsKk",
        "https://m.youtube.com/watch?v=hnd_600CsKk",
        "https://youtu.be/hnd_600CsKk?t=926",
        "https://www.youtube.com/shorts/hnd_600CsKk",
        "https://www.youtube.com/embed/hnd_600CsKk",
        "  https://www.youtube.com/live/hnd_600CsKk  ",
    ])("reads the video ID from %s", (link) => {
        expect(getYouTubeVideoId(link)).toBe("hnd_600CsKk");
    });

    it.each([
        "not a link",
        "https://example.com/watch?v=hnd_600CsKk",
        "https://www.youtube.com/watch?v=short",
        "https://www.youtube.com/@channel",
    ])("returns null for %s", (link) => {
        expect(getYouTubeVideoId(link)).toBeNull();
    });
});

describe("getYouTubeTimestampSeconds", () => {
    it.each([
        ["https://www.youtube.com/watch?v=hnd_600CsKk&t=926s", 926],
        ["https://www.youtube.com/watch?v=hnd_600CsKk&t=926", 926],
        ["https://youtu.be/hnd_600CsKk?t=15m26s", 926],
        ["https://youtu.be/hnd_600CsKk?t=1h2m3s", 3723],
        ["https://www.youtube.com/embed/hnd_600CsKk?start=926", 926],
        ["https://www.youtube.com/watch?v=hnd_600CsKk#t=926", 926],
    ])("reads the time from %s", (link, seconds) => {
        expect(getYouTubeTimestampSeconds(link)).toBe(seconds);
    });

    it.each([
        "https://www.youtube.com/watch?v=hnd_600CsKk",
        "https://www.youtube.com/watch?v=hnd_600CsKk&t=abc",
        "not a link",
    ])("returns null for %s", (link) => {
        expect(getYouTubeTimestampSeconds(link)).toBeNull();
    });
});
