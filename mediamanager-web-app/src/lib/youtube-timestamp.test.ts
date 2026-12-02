import { describe, expect, it } from "vitest";
import {
    formatYouTubeTimestamp,
    parseYouTubeTimestamp,
    youtubeUrlAtTimestamp,
} from "./youtube-timestamp";

describe("parseYouTubeTimestamp", () => {
    it.each([
        ["38:03", 2283],
        ["3803", 2283],
        ["1:02:05", 3725],
        ["010205", 3725],
        ["38", 2280],
        ["0:00", 0],
    ])("parses %s", (value, expected) => {
        expect(parseYouTubeTimestamp(value)).toBe(expected);
    });

    it.each(["", "38:60", "1:60:05", "1:02:60", "1:2:05", "1234567"])(
        "rejects invalid timestamp %s",
        (value) => {
            expect(parseYouTubeTimestamp(value)).toBeNull();
        },
    );
});

it("sets the timestamp query parameter without dropping existing parameters", () => {
    expect(youtubeUrlAtTimestamp("https://youtube.com/watch?v=abc&t=4", 2283)).toBe(
        "https://youtube.com/watch?v=abc&t=2283",
    );
});

it.each([
    [2283, "38:03"],
    [3725, "1:02:05"],
    [0, "00:00"],
    [1593, "26:33"],
])("formats %i seconds as %s", (seconds, expected) => {
    expect(formatYouTubeTimestamp(seconds)).toBe(expected);
});
